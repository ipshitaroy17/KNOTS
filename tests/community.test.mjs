import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test from 'node:test';
import sharp from 'sharp';

const documents = new Map();
const fake = { uid: null, documents };
globalThis.knotsCommunityTest = fake;
function reference(path) {
  const id = path.split('/').at(-1);
  return {
    id, path, collection: name => ({
      doc: key => reference(`${path}/${name}/${key ?? 'generated-reply'}`),
      where: (field, operator, threshold) => ({
        count: () => ({ get: async () => ({
          data: () => ({ count: [...documents].filter(([key, data]) =>
            key.startsWith(`${path}/${name}/`) && operator === '>' && data[field] > threshold).length }),
        }) }),
      }),
    }),
    get: async () => ({ id, exists: documents.has(path), data: () => documents.get(path), get: key => documents.get(path)?.[key] }),
    set: async (data, options) => documents.set(path, options?.merge ? {...documents.get(path), ...data} : data),
    delete: async () => documents.delete(path),
  };
}
const writer = {
  create: (ref, data) => documents.set(ref.path, data),
  set: (ref, data, options) => documents.set(ref.path, options?.merge ? { ...documents.get(ref.path), ...data } : data),
  update: (ref, data) => documents.set(ref.path, { ...documents.get(ref.path), ...data }),
  delete: ref => documents.delete(ref.path),
};
fake.db = {
  collection: path => ({ doc: id => reference(`${path}/${id ?? 'generated-post'}`) }),
  batch: () => ({ ...writer, commit: async () => {} }),
  recursiveDelete: async () => {},
  runTransaction: operation => operation({
    ...writer,
    get: ref => ref.get(),
    getAll: (...refs) => Promise.all(refs.map(ref => ref.get())),
  }),
};
const stub = source => ({ url: `data:text/javascript,${encodeURIComponent(source)}`, shortCircuit: true });
const hooks = registerHooks({
  resolve(specifier, context, next) {
    const mocks = {
      'firebase-admin/firestore': 'export const getFirestore = () => globalThis.knotsCommunityTest.db;',
      '@/lib/firebase/admin': 'export const getOptionalFirebaseAdminApp = () => ({});',
      '@/lib/firebase/session': 'export const getCurrentFirebaseUser = async () => { const {uid} = globalThis.knotsCommunityTest; return uid ? { uid, email: "private@example.com" } : null; };',
      '@/lib/firebase/config': 'export const getFirebaseClientConfig = () => ({ config: {} });',
      '@/lib/tutorials/queries': 'export const getVerifiedTutorial = async () => null;',
      'next/cache': 'export const revalidatePath = () => {};',
    };
    if (mocks[specifier]) return stub(mocks[specifier]);
    if (specifier.startsWith('@/')) return next(new URL(`../src/${specifier.slice(2)}.ts`, import.meta.url).href, context);
    if (/\/src\/lib\/(community|showcase)\//.test(context.parentURL || '') && specifier.startsWith('.') && !specifier.endsWith('.ts'))
      return next(specifier + '.ts', context);
    return next(specifier, context);
  },
});
const { makerPortfolioPath, parseAccountDisplayName, parsePost, parseTutorialLink } = await import('../src/lib/community/model.ts');
const { makerFromData, postFromData } = await import('../src/lib/community/data.ts');
const { processSharedPhoto } = await import('../src/lib/community/photos.ts');
const { POST } = await import('../src/app/api/community/posts/route.ts');
const { GET } = await import('../src/app/api/community/posts/[postId]/photo/route.ts');
const { addCommunityCommentAction, deleteCommunityPostAction, reportCommunityPostAction, toggleCommunityLikeAction } = await import('../src/app/community/actions.ts');
const { updateAccountDisplayName, updateUserProfileAction } = await import('../src/app/profile/actions.ts');
const { parseListing } = await import('../src/lib/showcase/model.ts');
const { POST: saveListing } = await import('../src/app/api/showcase/listings/route.ts');
const { GET: readListingPhoto } = await import('../src/app/api/showcase/listings/[listingId]/photos/[photoId]/route.ts');
const { changeListingStatus, setDirectoryVisibility } = await import('../src/app/sell/actions.ts');
const { markInboxRead } = await import('../src/app/inbox/actions.ts');
const { GET: unreadBadge } = await import('../src/app/api/inbox/unread/route.ts');
hooks.deregister();

const photo = await sharp({ create: { width: 40, height: 40, channels: 3, background: 'pink' } })
  .withExif({ IFD0: { Artist: 'Private camera owner' } }).jpeg().toBuffer();
function form(kind = 'help', fields = {}) {
  const data = new FormData();
  for (const [key, value] of Object.entries({ kind, caption: 'How do I finish this row?', stage: 'finished', ...fields })) data.set(key, value);
  return data;
}
const attachPhoto = data => {
  data.set('photo', new File([photo], 'make.jpg', { type: 'image/jpeg' }));
  return data;
};
const publish = body => POST(new Request('https://knots.test/api/community/posts', {
  method: 'POST', headers: { Origin: 'https://knots.test', Host: 'knots.test' }, body,
}));
const readPhoto = (id = 'generated-post') => GET(new Request('https://knots.test'), { params: Promise.resolve({ postId: id }) });

test('composer validates photo-led makes and accepts text-only crochet questions', () => {
  assert.ok(parsePost(form()).input);
  assert.match(parsePost(form('make')).error, /photo/);
  assert.match(parsePost(form('help', { caption: 'My email is private@example.com' })).error, /email/);
  assert.equal(parseTutorialLink('/projects/make-private/tutorials/one'), null);
  assert.equal(parseTutorialLink('/api/make/private/image'), null);
  assert.deepEqual(parseTutorialLink('https://youtu.be/h1iXqDpZNo4'), { video: 'h1iXqDpZNo4' });
  assert.deepEqual(parseTutorialLink('/projects/crochet-flower/tutorials/main'), { slug: 'crochet-flower', key: 'main' });
});

test('member views expose only approved author and post fields', () => {
  const maker = makerFromData('author', { name: 'Maker', bio: 'Hello', tags: ['Flowers'], email: 'private@example.com', stash: ['private'] });
  assert.deepEqual(Object.keys(maker).sort(), ['avatar', 'bio', 'id', 'name', 'tags']);
  const post = postFromData('post', { authorId: 'author', kind: 'make', caption: 'My make', project: 'secret', likes: 2, inStorage: true }, maker, 'viewer', false, false);
  assert.deepEqual(post.author, { id: 'author', name: 'Maker', avatar: 'initials' });
  assert.equal(post.owner, false);
  assert.equal('inStorage' in post || 'project' in post, false);
});

test('maker profile edits write only approved fields under the signed-in account', async () => {
  const profile = new FormData();
  for (const [key, value] of Object.entries({
    name: 'Second Maker', avatar: 'flower', bio: 'I make bags.', tags: 'Bags, Cotton',
    makerId: 'maker-one', email: 'private@example.com',
  })) profile.set(key, value);
  fake.uid = null;
  assert.equal((await updateUserProfileAction(profile)).success, false);
  fake.uid = 'maker-two';
  assert.equal((await updateUserProfileAction(profile)).success, true);
  assert.deepEqual(documents.get('maker_profiles/maker-two'), {
    name: 'Second Maker', avatar: 'flower', bio: 'I make bags.', tags: ['Bags', 'Cotton'],
  });
  assert.equal(documents.has('maker_profiles/maker-one'), false);
  fake.uid = null;
});

test('photo transformation strips embedded metadata and validates the declared type', async () => {
  const bytes = await processSharedPhoto(new File([photo], 'make.jpg', { type: 'image/jpeg' }));
  const metadata = await sharp(bytes).metadata();
  assert.equal(metadata.format, 'webp');
  assert.equal(metadata.exif, undefined);
  assert.equal(await processSharedPhoto(new File([photo], 'make.png', { type: 'image/png' })), null);
});

test('publish, member photo reads, interactions, private report deduplication and author deletion', async () => {
  assert.equal((await publish(form())).status, 401);
  assert.equal((await readPhoto()).status, 401);
  fake.uid = 'maker-one';
  assert.equal((await publish(attachPhoto(form('make', { sourceProject: 'make-secret' })))).status, 403);
  documents.set('user_projects/maker-one__made', { user_id: 'maker-one', project_id: 'made', photo: 'private source' });
  const published = await publish(attachPhoto(form('make', { sourceProject: 'made', tutorial: 'https://youtu.be/h1iXqDpZNo4' })));
  assert.equal(published.status, 201);
  const { id } = await published.json();
  const key = `member_posts/${id}`;
  assert.equal(documents.get(key).authorId, 'maker-one');
  assert.match(documents.get(key).makerKey, /^maker-one:/);
  assert.equal('sourceProject' in documents.get(key), false);
  fake.uid = 'maker-two';
  const shared = await readPhoto(id);
  assert.equal(shared.status, 200);
  assert.equal(shared.headers.get('cache-control'), 'private, no-store');
  assert.equal((await readPhoto('make-secret')).status, 404);
  assert.equal((await deleteCommunityPostAction(id)).success, false);
  assert.equal((await toggleCommunityLikeAction(id, true)).success, true);
  await toggleCommunityLikeAction(id, true);
  assert.equal(documents.get(key).likes, 1);
  assert.equal((await addCommunityCommentAction(id, 'Nice stitches!')).success, true);
  assert.equal(documents.get(key).replyCount, 1);
  assert.equal((await reportCommunityPostAction(id, 'Something else')).success, true);
  assert.match((await reportCommunityPostAction(id, 'Spam')).message, /already/);
  const reports = Array.from(documents.keys()).filter(path => path.startsWith('member_reports/'));
  assert.equal(reports.length, 1);
  assert.equal(documents.get(reports[0]).reason, 'Something else');
  fake.uid = 'maker-one';
  assert.equal((await deleteCommunityPostAction(id)).success, true);
  assert.equal((await readPhoto(id)).status, 404);
  assert.equal(documents.get(reports[0]).reason, 'Something else');
  assert.equal((await publish(form())).status, 201);
  assert.equal('makerKey' in documents.get(key), false);
});

test('listing validation requires a currency with price and a deliberately uploaded or retained photo when publishing', () => {
  const data = listingForm('published', { price: '29.50' });
  assert.match(parseListing(data).error, /currency/);
  data.set('currency', 'INR');
  assert.match(parseListing(data).error, /photo/);
  attachPhoto(data);
  assert.deepEqual(parseListing(data).input.price, { minor: 2950, currency: 'INR' });
});

function listingForm(status, fields = {}) {
  const data = new FormData();
  for (const [key, value] of Object.entries({ status, title: 'Cotton flower', category: 'make', description: 'Cotton crochet flower.', ...fields })) {
    data.set(key, value);
  }
  return data;
}
function sendListing(data) {
  return saveListing(new Request('https://knots.test/api/showcase/listings', {
    method: 'POST', headers: { Origin: 'https://knots.test', Host: 'knots.test' }, body: data,
  }));
}

test('a listing photo follows seller ownership, publication, opt-in, archive, and draft reopening', async () => {
  fake.uid = 'seller-one';
  assert.equal((await setDirectoryVisibility(true)).ok, true);
  const created = await sendListing(attachPhoto(listingForm('draft')));
  assert.equal(created.status, 201);
  const { id } = await created.json();
  const ref = `showcase_listings/${id}`;
  const photoId = documents.get(ref).photos[0].id;
  const getPhoto = () => readListingPhoto(new Request('https://knots.test'), { params: Promise.resolve({ listingId: id, photoId }) });
  fake.uid = 'seller-two';
  assert.equal((await getPhoto()).status, 404);
  assert.equal((await sendListing(listingForm('draft', { id, version: '1' }))).status, 404);
  assert.equal((await changeListingStatus(id, 'archived', 1)).ok, false);
  fake.uid = 'seller-one';
  const edit = listingForm('published', { id, version: '1', keep: photoId });
  assert.equal((await sendListing(edit)).status, 200);
  fake.uid = 'seller-two';
  assert.equal((await getPhoto()).status, 200);
  fake.uid = 'seller-one';
  assert.equal((await setDirectoryVisibility(false)).ok, true);
  fake.uid = 'seller-two';
  assert.equal((await getPhoto()).status, 404);
  fake.uid = 'seller-one';
  assert.equal((await getPhoto()).status, 200);
  assert.equal((await setDirectoryVisibility(true)).ok, true);
  assert.equal((await changeListingStatus(id, 'archived', 2)).ok, true);
  fake.uid = 'seller-two';
  assert.equal((await getPhoto()).status, 404);
  fake.uid = 'seller-one';
  assert.equal((await changeListingStatus(id, 'draft', 3)).ok, true);
  assert.deepEqual(documents.get(ref).photos.map(photo => photo.id), [photoId]);
});

test('notifications respect settings, ignore self activity, deduplicate likes and mark only the caller’s inbox', async () => {
  const owner = 'inbox-owner';
  const actor = 'inbox-actor';
  const post = 'notify-test';
  documents.set(`member_posts/${post}`, { authorId: owner, likes: 0, replyCount: 0 });
  documents.set(`users/${owner}`, { settings: { likes: false } });
  fake.uid = owner;
  await addCommunityCommentAction(post, 'My own reply');
  await toggleCommunityLikeAction(post, true);
  fake.uid = actor;
  await toggleCommunityLikeAction(post, true);
  const prefix = `member_inbox/${owner}/items/`;
  assert.equal([...documents.keys()].filter(key => key.startsWith(prefix)).length, 0);
  await addCommunityCommentAction(post, 'Member reply');
  const replyId = `reply:${post}:generated-reply`;
  assert.ok(documents.get(prefix + replyId).unreadAt > 0);
  await markInboxRead(replyId);
  assert.ok(documents.get(prefix + replyId).unreadAt > 0);
  documents.set(`users/${owner}`, { settings: { likes: true } });
  await toggleCommunityLikeAction(post, false);
  await toggleCommunityLikeAction(post, true);
  const likeId = `like:${post}:${actor}`;
  const firstLike = documents.get(prefix + likeId);
  await toggleCommunityLikeAction(post, false);
  await toggleCommunityLikeAction(post, true);
  assert.equal(documents.get(prefix + likeId), firstLike);
  fake.uid = owner;
  await markInboxRead(replyId);
  assert.equal(documents.get(prefix + replyId).unreadAt, 0);
  await markInboxRead();
  assert.ok(documents.get(`member_inbox/${owner}`).readThrough >= firstLike.unreadAt);
});


test('KNOTS account names are separate from the public portfolio, and preserve private account settings', async () => {
  assert.equal(makerPortfolioPath('maker-one'), '/community/makers/maker-one');
  assert.equal(parseAccountDisplayName('  Ipshita  '), 'Ipshita');
  assert.equal(parseAccountDisplayName('line\nbreak'), null);
  assert.equal(parseAccountDisplayName('private@example.com'), null);

  const user = 'name-owner';
  const accountPath = `users/${user}`;
  const portfolioPath = `maker_profiles/${user}`;
  documents.set(accountPath, { display_name: 'Google Name', email: 'private@example.com', settings: { likes: false } });
  documents.set(portfolioPath, { name: 'Crochet Studio' });
  const form = new FormData();
  form.set('displayName', '  Ipshita  ');
  form.set('uid', 'other-user');
  fake.uid = null;
  assert.equal((await updateAccountDisplayName(form)).success, false);
  fake.uid = user;
  assert.deepEqual(await updateAccountDisplayName(form), { success: true, name: 'Ipshita' });
  assert.equal(documents.get(accountPath).display_name, 'Ipshita');
  assert.equal(documents.get(accountPath).email, 'private@example.com');
  assert.deepEqual(documents.get(accountPath).settings, { likes: false });
  assert.deepEqual(documents.get(portfolioPath), { name: 'Crochet Studio' });
  assert.equal(documents.has('users/other-user'), false);
  fake.uid = null;
});

test('the Inbox badge responds only for the session owner and clears as notifications are read', async () => {
  const owner = 'badge-owner';
  const viewer = 'badge-other';
  const feed = `member_inbox/${owner}`;
  documents.set(feed, { readThrough: 10 });
  const like = 'like:badge-post:badge-other';
  documents.set(`${feed}/items/${like}`, { unreadAt: 20 });
  documents.set(`${feed}/items/reply:badge-post:old`, { unreadAt: 10 });

  fake.uid = null;
  assert.equal((await unreadBadge()).status, 401);
  fake.uid = viewer;
  assert.deepEqual(await (await unreadBadge()).json(), { unread: 0 });
  fake.uid = owner;
  const response = await unreadBadge();
  assert.equal(response.headers.get('cache-control'), 'private, no-store');
  assert.deepEqual(await response.json(), { unread: 1 });
  assert.equal((await markInboxRead(like)).ok, true);
  assert.deepEqual(await (await unreadBadge()).json(), { unread: 0 });
  fake.uid = null;
});
