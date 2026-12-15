import Link from 'next/link';
import { getStashDataAction } from '@/app/stash/actions';
import { loadWorkspaceMaterials } from '@/app/workspace/material-actions';
import type { MaterialItem } from '@/lib/tutorials/types';
import { seedMaterials } from '@/lib/workspace/materials';
import WorkspaceMaterialsEditor from './WorkspaceMaterialsEditor';

export default async function WorkspaceMaterials({ videoId, tutorialMaterials }: {
  videoId: string; tutorialMaterials: MaterialItem[];
}) {
  const [saved, stash] = await Promise.all([loadWorkspaceMaterials(videoId), getStashDataAction()]);
  return <section className="c bg-butter/65 p-5 sm:p-6 mt-5 space-y-4 text-ink" aria-labelledby="workspace-materials">
    <div className="flex flex-wrap justify-between items-center gap-2">
      <h2 id="workspace-materials" className="dsp text-2xl">Materials checklist</h2>
      <Link href="/stash" className="tb text-xs bg-lilac">Open my stash →</Link>
    </div>
    <p className="text-sm">Review what the tutorial lists or add your own supplies. For missing amounts, leave the field blank until you know. Comparing does not change your stash.</p>
    {!tutorialMaterials.length && !saved?.rows?.length && <p className="text-sm">No linked written materials list. Add the yarn, hooks, and notions the creator mentions.</p>}
    <WorkspaceMaterialsEditor key={videoId} videoId={videoId} initialRows={saved?.rows ?? seedMaterials(tutorialMaterials)}
      storageAvailable={saved !== null}
      stash={stash.authenticated && !stash.error ? {
        yarns: stash.yarns.map(y => ({ name: y.name, weight: y.weight, yards: y.yardage })),
        hooks: stash.hooks.map(h => h.size),
      } : null} />
  </section>;
}
