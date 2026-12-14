import { getFirestore } from 'firebase-admin/firestore';
import { getOptionalFirebaseAdminApp } from '@/lib/firebase/admin';
import { getCurrentFirebaseUser } from '@/lib/firebase/session';
import type { Project, CatalogueFilters, CatalogueQueryResult } from './types';
import type { ProjectDifficulty } from '@/lib/firebase/types';
import type { MakeProposalRecord } from '@/lib/make/types';
import { sanitizeSearchQuery } from './sanitize';
import { matchesCatalogueSearch } from './discover-search';

export { sanitizeSearchQuery };

function mapDocToProject(id: string, data: Record<string, unknown>): Project {
  return {
    id,
    slug: typeof data.slug === 'string' ? data.slug : id,
    title: typeof data.title === 'string' ? data.title : '',
    description: typeof data.description === 'string' ? data.description : null,
    category: typeof data.category === 'string' ? data.category : 'accessories',
    difficulty: (data.difficulty as ProjectDifficulty) || 'beginner',
    thumbnail_url: typeof data.thumbnail_url === 'string' ? data.thumbnail_url : null,
    estimated_duration:
      typeof data.estimated_duration === 'string' ? data.estimated_duration : null,
    estimated_minutes:
      typeof data.estimated_minutes === 'number' ? data.estimated_minutes : null,
    materials: Array.isArray(data.materials) ? (data.materials as string[]) : [],
    skills: Array.isArray(data.skills) ? (data.skills as string[]) : [],
    published: Boolean(data.published),
    created_at:
      typeof data.created_at === 'string' ? data.created_at : new Date().toISOString(),
    updated_at:
      typeof data.updated_at === 'string' ? data.updated_at : new Date().toISOString(),
  };
}

/**
 * Fetches published catalogue projects from Cloud Firestore matching optional
 * search, category, and difficulty filters.
 */
export async function getPublishedProjects(
  filters: CatalogueFilters = {},
  limit?: number
): Promise<CatalogueQueryResult> {
  const page = Math.max(1, filters.page ?? 1);
  const pageSize = Math.max(1, filters.pageSize ?? limit ?? 12);

  const adminApp = getOptionalFirebaseAdminApp();
  if (!adminApp) {
    return {
      projects: [],
      totalCount: 0,
      page,
      pageSize,
      totalPages: 1,
      error: 'Firebase Admin SDK is not configured. Please check your environment variables.',
    };
  }

  try {
    const db = getFirestore(adminApp);
    const snapshot = await db
      .collection('projects')
      .where('published', '==', true)
      .get();

    let projects = snapshot.docs.map((doc) =>
      mapDocToProject(doc.id, doc.data() as Record<string, unknown>)
    );

    if (filters.category && filters.category !== 'all') {
      projects = projects.filter((p) => p.category === filters.category);
    }

    if (filters.difficulty && filters.difficulty !== 'all') {
      projects = projects.filter((p) => p.difficulty === filters.difficulty);
    }

    const cleanSearch = sanitizeSearchQuery(filters.search).toLowerCase();
    if (cleanSearch) {
      projects = projects.filter((p) => {
        const titleMatch = p.title.toLowerCase().includes(cleanSearch);
        const descMatch = (p.description ?? '').toLowerCase().includes(cleanSearch);
        const skillsMatch = p.skills.some((s) => s.toLowerCase().includes(cleanSearch));
        return titleMatch || descMatch || skillsMatch || matchesCatalogueSearch(p, filters.search);
      });
    }

    // Deterministic secondary ordering by id
    projects.sort((a, b) => {
      const titleCmp = a.title.localeCompare(b.title);
      return titleCmp !== 0 ? titleCmp : a.id.localeCompare(b.id);
    });

    const totalCount = projects.length;
    const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
    const start = (page - 1) * pageSize;
    const paged = projects.slice(start, start + pageSize);

    return {
      projects: paged,
      totalCount,
      page,
      pageSize,
      totalPages,
      error: null,
    };
  } catch (err) {
    console.error('[getPublishedProjects] Firestore error:', err);
    return {
      projects: [],
      totalCount: 0,
      page,
      pageSize,
      totalPages: 1,
      error: 'Unable to load projects from the catalogue right now.',
    };
  }
}

/**
 * Fetches a private user-generated Make This proposal by slug (`make-<id>`).
 * Strictly enforces owner-only access via the authenticated Firebase session.
 */
export async function getMakeProposalBySlug(
  slug: string
): Promise<MakeProposalRecord | null> {
  if (!slug.startsWith('make-')) return null;
  const proposalId = slug.slice('make-'.length);
  if (!proposalId) return null;

  const adminApp = getOptionalFirebaseAdminApp();
  const user = await getCurrentFirebaseUser();
  if (!adminApp || !user) return null;

  try {
    const db = getFirestore(adminApp);
    const snap = await db.collection('make_proposals').doc(proposalId).get();
    if (!snap.exists) return null;
    const record = snap.data() as MakeProposalRecord;
    if (record.user_id !== user.uid || !record.project) return null;
    return record;
  } catch {
    return null;
  }
}

/**
 * Fetches a single published project by slug from Cloud Firestore.
 */
export async function getProjectBySlug(slug: string): Promise<Project | null> {
  if (slug.startsWith('make-')) {
    const record = await getMakeProposalBySlug(slug);
    if (!record?.project) return null;
    const p = record.project;
    return {
      id: record.slug,
      slug: record.slug,
      title: p.overview.name,
      description: p.overview.description,
      category: 'custom-make',
      difficulty: p.overview.difficulty,
      thumbnail_url:
        record.image_data_url || '/illustrations/projects/project-placeholder.svg',
      estimated_duration: p.overview.estimatedTime,
      estimated_minutes: p.overview.estimatedMinutes,
      materials: [
        `${p.materials.yarnWeight} — ${p.materials.yarnType} (${p.materials.estimatedQuantity})`,
        `Hook: ${p.materials.hookSize}`,
        ...p.materials.additionalTools,
      ],
      skills: p.stitchesAndTechniques.requiredStitches,
      published: true,
      created_at: record.created_at,
      updated_at: record.updated_at,
    };
  }

  const adminApp = getOptionalFirebaseAdminApp();
  if (!adminApp || !slug) return null;

  try {
    const db = getFirestore(adminApp);
    const directDoc = await db.collection('projects').doc(slug).get();

    if (directDoc.exists) {
      const project = mapDocToProject(
        directDoc.id,
        directDoc.data() as Record<string, unknown>
      );
      return project.published ? project : null;
    }

    // Fallback query if document ID differs from slug
    const querySnap = await db
      .collection('projects')
      .where('slug', '==', slug)
      .where('published', '==', true)
      .limit(1)
      .get();

    if (querySnap.empty) return null;
    const doc = querySnap.docs[0];
    return mapDocToProject(doc.id, doc.data() as Record<string, unknown>);
  } catch (err) {
    console.error('[getProjectBySlug] Firestore error:', err);
    return null;
  }
}
