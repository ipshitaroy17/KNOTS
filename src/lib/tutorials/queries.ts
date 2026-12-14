import { getFirestore } from 'firebase-admin/firestore';
import { getOptionalFirebaseAdminApp } from '@/lib/firebase/admin';
import { parseYouTubeVideoId } from '@/lib/youtube/parseVideoId';
import type { PatternSourceType, TutorialReviewStatus } from '@/lib/firebase/types';
import type { Tutorial, PatternStep, MaterialItem } from './types';

function mapStepDocToDomain(id: string, data: Record<string, unknown>): PatternStep {
  const timestampVerified = Boolean(data.timestamp_verified);
  const rawTimestamp =
    typeof data.video_timestamp_seconds === 'number'
      ? data.video_timestamp_seconds
      : null;

  return {
    id,
    tutorialId: typeof data.tutorial_id === 'string' ? data.tutorial_id : '',
    stepNumber: typeof data.step_number === 'number' ? data.step_number : 1,
    stepIdentifier:
      typeof data.step_identifier === 'string' ? data.step_identifier : id,
    title: typeof data.title === 'string' ? data.title : '',
    instruction: typeof data.instruction === 'string' ? data.instruction : '',
    stitchCount: typeof data.stitch_count === 'string' ? data.stitch_count : null,
    abbreviations: Array.isArray(data.abbreviations)
      ? (data.abbreviations as string[])
      : [],
    notes: typeof data.notes === 'string' ? data.notes : null,
    videoTimestampSeconds: timestampVerified ? rawTimestamp : null,
    timestampVerified,
    createdAt:
      typeof data.created_at === 'string' ? data.created_at : new Date().toISOString(),
    updatedAt:
      typeof data.updated_at === 'string' ? data.updated_at : new Date().toISOString(),
  };
}

function mapTutorialDocToDomain(
  id: string,
  data: Record<string, unknown>,
  steps?: PatternStep[]
): Tutorial {
  const parsedAbbreviations =
    typeof data.abbreviations === 'object' &&
    data.abbreviations !== null &&
    !Array.isArray(data.abbreviations)
      ? (data.abbreviations as Record<string, string>)
      : {};

  const parsedMaterials = Array.isArray(data.materials_details)
    ? (data.materials_details as MaterialItem[])
    : [];

  return {
    id,
    projectId: typeof data.project_id === 'string' ? data.project_id : '',
    tutorialKey: typeof data.tutorial_key === 'string' ? data.tutorial_key : 'main',
    title: typeof data.title === 'string' ? data.title : '',
    learningObjective:
      typeof data.learning_objective === 'string' ? data.learning_objective : '',
    terminology: typeof data.terminology === 'string' ? data.terminology : 'US',
    abbreviations: parsedAbbreviations,
    materialsDetails: parsedMaterials,
    patternSourceType:
      (data.pattern_source_type as PatternSourceType) || 'original_loop',
    patternSourceTitle:
      typeof data.pattern_source_title === 'string' ? data.pattern_source_title : null,
    patternSourceAuthor:
      typeof data.pattern_source_author === 'string' ? data.pattern_source_author : null,
    patternSourceUrl:
      typeof data.pattern_source_url === 'string' ? data.pattern_source_url : null,
    patternLicense:
      typeof data.pattern_license === 'string' ? data.pattern_license : null,
    patternPermissionNotes:
      typeof data.pattern_permission_notes === 'string'
        ? data.pattern_permission_notes
        : null,
    patternTested: Boolean(data.pattern_tested),
    patternTestedNotes:
      typeof data.pattern_tested_notes === 'string' ? data.pattern_tested_notes : null,
    videoUrl: typeof data.video_url === 'string' ? data.video_url : null,
    videoCreatorName:
      typeof data.video_creator_name === 'string' ? data.video_creator_name : null,
    videoCreatorUrl:
      typeof data.video_creator_url === 'string' ? data.video_creator_url : null,
    videoEmbedAllowed: Boolean(data.video_embed_allowed),
    reviewStatus: (data.review_status as TutorialReviewStatus) || 'draft',
    publishedAt: typeof data.published_at === 'string' ? data.published_at : null,
    createdAt:
      typeof data.created_at === 'string' ? data.created_at : new Date().toISOString(),
    updatedAt:
      typeof data.updated_at === 'string' ? data.updated_at : new Date().toISOString(),
    steps,
  };
}

/**
 * Fetch all verified and published tutorials for a given project ID from Cloud Firestore.
 */
export async function getVerifiedTutorialsByProjectId(
  projectId: string
): Promise<Tutorial[]> {
  const adminApp = getOptionalFirebaseAdminApp();
  if (!adminApp || !projectId) return [];

  try {
    const db = getFirestore(adminApp);
    const snapshot = await db
      .collection('tutorials')
      .where('project_id', '==', projectId)
      .where('review_status', '==', 'verified_published')
      .orderBy('created_at', 'asc')
      .get();

    return snapshot.docs.map((doc) =>
      mapTutorialDocToDomain(doc.id, doc.data() as Record<string, unknown>)
    );
  } catch (err) {
    console.error(`[tutorials] Error fetching tutorials for project ${projectId}:`, err);
    return [];
  }
}

/**
 * Fetch all verified and published tutorials for a given project slug.
 */
export async function getVerifiedTutorialsByProjectSlug(
  slug: string
): Promise<Tutorial[]> {
  const adminApp = getOptionalFirebaseAdminApp();
  if (!adminApp || !slug) return [];

  try {
    const db = getFirestore(adminApp);
    const projectDoc = await db.collection('projects').doc(slug).get();
    if (!projectDoc.exists || projectDoc.data()?.published !== true) {
      return [];
    }

    return getVerifiedTutorialsByProjectId(projectDoc.id);
  } catch {
    return [];
  }
}

/**
 * Fetch a specific verified and published tutorial by project slug and tutorial key,
 * including its ordered pattern steps.
 */
export async function getVerifiedTutorial(
  projectSlug: string,
  tutorialKey: string
): Promise<Tutorial | null> {
  const adminApp = getOptionalFirebaseAdminApp();
  if (!adminApp || !projectSlug || !tutorialKey) return null;

  try {
    const db = getFirestore(adminApp);
    const projectDoc = await db.collection('projects').doc(projectSlug).get();
    if (!projectDoc.exists || projectDoc.data()?.published !== true) {
      return null;
    }

    const tutSnap = await db
      .collection('tutorials')
      .where('project_id', '==', projectDoc.id)
      .where('tutorial_key', '==', tutorialKey)
      .where('review_status', '==', 'verified_published')
      .limit(1)
      .get();

    if (tutSnap.empty) {
      return null;
    }

    const tutDoc = tutSnap.docs[0];
    const stepsSnap = await db
      .collection('pattern_steps')
      .where('tutorial_id', '==', tutDoc.id)
      .orderBy('step_number', 'asc')
      .get();

    const steps = stepsSnap.docs.map((s) =>
      mapStepDocToDomain(s.id, s.data() as Record<string, unknown>)
    );

    return mapTutorialDocToDomain(
      tutDoc.id,
      tutDoc.data() as Record<string, unknown>,
      steps
    );
  } catch (err) {
    console.error('[tutorials] Error fetching verified tutorial:', err);
    return null;
  }
}

export async function getVerifiedTutorialByProjectId(
  projectId: string
): Promise<Tutorial | null> {
  const tutorials = await getVerifiedTutorialsByProjectId(projectId);
  return tutorials.length > 0 ? tutorials[0] : null;
}

export async function getVerifiedTutorialByProjectSlug(
  slug: string
): Promise<Tutorial | null> {
  const tutorials = await getVerifiedTutorialsByProjectSlug(slug);
  return tutorials.length > 0 ? tutorials[0] : null;
}


/** Reuse an existing reviewed lesson when a search result has the same canonical YouTube URL. */
export async function findTutorialForVideo(videoId: string, preferred?: { slug: string; key: string }) {
  if (!/^[A-Za-z0-9_-]{11}$/.test(videoId)) return null;
  try {
    const adminApp = getOptionalFirebaseAdminApp();
    if (!adminApp) return null;
    if (preferred) {
      const tutorial = await getVerifiedTutorial(preferred.slug, preferred.key);
      if (tutorial?.videoEmbedAllowed && parseYouTubeVideoId(tutorial.videoUrl) === videoId) {
        return { tutorial, ref: preferred };
      }
    }
    const db = getFirestore(adminApp);
    const urls = [
      `https://www.youtube.com/watch?v=${videoId}`,
      `https://youtube.com/watch?v=${videoId}`,
      `https://youtu.be/${videoId}`,
      `https://www.youtube.com/embed/${videoId}`,
      `https://youtube.com/embed/${videoId}`,
      `https://m.youtube.com/watch?v=${videoId}`,
    ];
    const results = await db.collection('tutorials').where('video_url', 'in', urls).get();
    for (const doc of results.docs) {
      const data = doc.data();
      if (data.review_status !== 'verified_published' || data.video_embed_allowed !== true
        || typeof data.project_id !== 'string' || typeof data.tutorial_key !== 'string') continue;
      const tutorial = await getVerifiedTutorial(data.project_id, data.tutorial_key);
      if (tutorial?.videoEmbedAllowed && parseYouTubeVideoId(tutorial.videoUrl) === videoId) {
        return { tutorial, ref: { slug: data.project_id, key: data.tutorial_key } };
      }
    }
  } catch {
    // A video without a matching published lesson can still use creator chapters.
  }
  return null;
}
