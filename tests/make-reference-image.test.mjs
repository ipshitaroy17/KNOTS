import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test from 'node:test';

const image = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Zl1sAAAAASUVORK5CYII=', 'base64');
const base = 'https://knots.test/api/make/fixture/image';
const parts = new Map();
const snapshot = () => ({ data: () => globalThis.makeImageFixture.record });
const ref = {
  get: async () => snapshot(),
  collection: name => ({ doc: id => `${name}/${id}` }),
  firestore: {
    getAll: async (...paths) => paths.map(path => ({ data: () => parts.get(path) })),
    runTransaction: async callback => callback({
      get: async () => snapshot(),
      update: (_ref, fields) => Object.assign(globalThis.makeImageFixture.record, fields),
      set: (path, data) => parts.set(path, data),
    }),
  },
};
globalThis.makeImageFixture = {
  user: null,
  record: null,
  ref,
  storageBucket: undefined,
  storage: new Map(),
  progressRecord: null,
  deletedObjects: [],
};
const stub = source => ({ url: 'data:text/javascript,' + encodeURIComponent(source), shortCircuit: true });
const hooks = registerHooks({
  resolve(specifier, context, next) {
    const mockModules = {
      'firebase-admin/firestore': `export const getFirestore = () => ({ collection: name => ({ doc: () => {
        const fixture = globalThis.makeImageFixture;
        return name === 'project_photos' ? { get: async () => ({ exists: Boolean(fixture.progressRecord), data: () => fixture.progressRecord }), delete: async () => { fixture.progressRecord = null; } } : fixture.ref;
      } }) });`,
      'firebase-admin/storage': `export const getStorage = () => ({ bucket: () => ({ file: path => ({
        download: async () => { const bytes = globalThis.makeImageFixture.storage.get(path); if (bytes) return [bytes]; throw Object.assign(new Error('Missing'), {code:404}); },
        delete: async () => globalThis.makeImageFixture.deletedObjects.push(path),
      }) }) });`,
      '@/lib/firebase/admin': 'export const getOptionalFirebaseAdminApp = () => ({});',
      '@/lib/firebase/config': 'export const getFirebaseClientConfig = () => ({ config: { storageBucket: globalThis.makeImageFixture.storageBucket } });',
      '@/lib/firebase/session': 'export const getCurrentFirebaseUser = async () => globalThis.makeImageFixture.user;',
    };
    if (mockModules[specifier]) return stub(mockModules[specifier]);
    if (specifier === 'next/server') return next('next/server.js', context);
    if (specifier.startsWith('@/')) return next(new URL(`../src/${specifier.slice(2)}.ts`, import.meta.url).href, context);
    return next(specifier, context);
  },
});
const { GET, POST } = await import('../src/app/api/make/[proposalId]/image/route.ts');
const { DELETE: deleteProgressPhoto } = await import('../src/app/api/projects/[projectId]/photos/route.ts');
hooks.deregister();
const context = { params: Promise.resolve({ proposalId: 'fixture' }) };
const get = () => GET(new Request(base), context);
function upload(bytes, origin = 'https://knots.test') {
  const formData = new FormData();
  formData.set('file', new File([bytes], 'reference.png', { type: 'image/png' }));
  return POST(new Request(base, { method: 'POST', body: formData, headers: { Origin: origin, Host: 'knots.test' } }), context);
}

test('older reference photos are recovered from owner storage or the private legacy preview', async () => {
  const fixture = globalThis.makeImageFixture;
  fixture.user = { uid: 'owner' };
  fixture.storageBucket = 'test-bucket';
  fixture.record = { user_id: 'owner', project: {}, image_storage_path: 'users/owner/make_inspiration/legacy.png' };
  fixture.storage.set(fixture.record.image_storage_path, image);
  const stored = await get();
  assert.equal(stored.status, 200);
  assert.deepEqual(Buffer.from(await stored.arrayBuffer()), image);
  fixture.record.image_storage_path = 'users/someone-else/make_inspiration/legacy.png';
  fixture.storage.set(fixture.record.image_storage_path, image);
  assert.equal((await get()).status, 404);
  fixture.record.image_data_url = `data:image/png;base64,${image.toString('base64')}`;
  assert.deepEqual(Buffer.from(await (await get()).arrayBuffer()), image);
});

test('reattachment preserves the exact upload and requires the project owner on every read and write', async () => {
  const fixture = globalThis.makeImageFixture;
  fixture.storageBucket = undefined;
  const project = { overview: { name: 'Existing pattern' } };
  fixture.record = { user_id: 'owner', project, image_storage_mode: 'none' };
  fixture.user = null;
  assert.equal((await get()).status, 401);
  fixture.user = { uid: 'another-account' };
  assert.equal((await get()).status, 404);
  assert.equal((await upload(image)).status, 404);
  fixture.user = { uid: 'owner' };
  assert.equal((await get()).status, 404);
  assert.equal((await upload(image, 'https://another.test')).status, 403);
  assert.equal((await upload(Buffer.from('Not a PNG image'))).status, 400);
  const original = Buffer.concat([image, Buffer.alloc(900_000, 7)]);
  assert.equal((await upload(original)).status, 200);
  assert.equal(fixture.record.project, project);
  assert.equal(fixture.record.image_storage_mode, 'firestore_original');
  assert.equal(parts.size, 2);
  const stored = await get();
  assert.equal(stored.headers.get('content-type'), 'image/png');
  assert.equal(stored.headers.get('cache-control'), 'private, no-store');
  assert.deepEqual(Buffer.from(await stored.arrayBuffer()), original);
  assert.equal((await upload(image)).status, 409);
  fixture.user = { uid: 'another-account' };
  assert.equal((await get()).status, 404);
});

test('deleting progress-photo metadata only deletes a Storage object from the caller’s progress-photo folder', async () => {
  const fixture = globalThis.makeImageFixture;
  fixture.user = { uid: 'owner' };
  fixture.storageBucket = 'test-bucket';
  const { NextRequest } = await import('next/server.js');
  const request = new NextRequest('https://knots.test/api/projects/demo/photos?photoId=fixture', { method: 'DELETE' });
  const project = { params: Promise.resolve({ projectId: 'demo' }) };
  fixture.progressRecord = { user_id: 'owner', project_id: 'demo', storage_path: 'users/another-account/progress_photos/123-rose.png' };
  assert.equal((await deleteProgressPhoto(request, project)).status, 200);
  assert.deepEqual(fixture.deletedObjects, []);
  assert.equal(fixture.progressRecord, null);

  const ownedPath = 'users/owner/progress_photos/123-rose.png';
  fixture.progressRecord = { user_id: 'owner', project_id: 'demo', storage_path: ownedPath };
  assert.equal((await deleteProgressPhoto(request, project)).status, 200);
  assert.deepEqual(fixture.deletedObjects, [ownedPath]);
});

test('library Make This thumbnails use the private image route and preserve the original', async () => {
  const { default: sharp } = await import('sharp');
  const { savedMakeThumbnailUrl } = await import('../src/lib/make/reference-url.ts');
  const thumbnailPath = savedMakeThumbnailUrl({ category: 'custom-make', slug: 'make-fixture' });
  assert.equal(thumbnailPath, '/api/make/fixture/image?size=thumb');
  assert.equal(savedMakeThumbnailUrl({ category: 'flowers', slug: 'make-fixture' }), undefined);
  assert.equal(savedMakeThumbnailUrl({ category: 'custom-make', slug: 'make-unsafe/slug' }), undefined);

  const fixture = globalThis.makeImageFixture;
  const original = await sharp({
    create: { width: 1000, height: 600, channels: 3, background: '#f7c4d0' },
  }).png().toBuffer();
  fixture.storageBucket = 'test-bucket';
  fixture.record = { user_id: 'owner', project: {}, image_storage_path: 'users/owner/make_inspiration/library.png' };
  fixture.storage.set(fixture.record.image_storage_path, original);
  const getThumbnail = () => GET(new Request('https://knots.test' + thumbnailPath), context);
  fixture.user = null;
  assert.equal((await getThumbnail()).status, 401);
  fixture.user = { uid: 'another-account' };
  assert.equal((await getThumbnail()).status, 404);
  fixture.user = { uid: 'owner' };
  const response = await getThumbnail();
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'private, no-store');
  assert.equal(response.headers.get('content-type'), 'image/webp');
  const metadata = await sharp(Buffer.from(await response.arrayBuffer())).metadata();
  assert.equal(metadata.width, 420);
  assert.equal(metadata.height, 252);
  assert.deepEqual(Buffer.from(await (await get()).arrayBuffer()), original);
});
