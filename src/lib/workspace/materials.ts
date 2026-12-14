import type { MaterialItem } from '../tutorials/types';

export type MaterialRow = { kind: 'yarn' | 'hook' | 'other'; item: string; amount: string; notes: string };
export type MaterialStash = { yarns: { name: string; weight: string | null; yards: number }[]; hooks: string[] };

const normalize = (value: string) => value.normalize('NFKC').toLowerCase().replace(/[_-]/g, ' ').replace(/\s+/g, ' ').trim();

export function seedMaterials(materials: MaterialItem[]): MaterialRow[] {
  return materials.filter(m => m && typeof m.item === 'string' && m.item.trim()).slice(0, 30).map(m => {
    const label = normalize((typeof m.category === 'string' ? m.category : '') + ' ' + m.item);
    return {
      kind: /\b(?:yarn|thread)\b/.test(label) ? 'yarn' : /\bhooks?\b/.test(label) ? 'hook' : 'other',
      item: m.item.trim().slice(0, 120), amount: typeof m.quantity === 'string' ? m.quantity.trim().slice(0, 60) : '',
      notes: typeof m.notes === 'string' ? m.notes.trim().slice(0, 240) : '',
    };
  });
}

export function parseMaterialRows(value: unknown): MaterialRow[] | null {
  if (!Array.isArray(value) || value.length > 30) return null;
  const output: MaterialRow[] = [];
  for (const raw of value) {
    if (!raw || typeof raw !== 'object') return null;
    const { kind, item, amount, notes } = raw as Partial<MaterialRow>;
    if ((kind !== 'yarn' && kind !== 'hook' && kind !== 'other') || typeof item !== 'string' || !item.trim()
      || item.length > 120 || typeof amount !== 'string' || amount.length > 60 || typeof notes !== 'string' || notes.length > 240) return null;
    output.push({ kind, item: item.trim(), amount: amount.trim(), notes: notes.trim() });
  }
  return output;
}

function hookMm(value: string): number | undefined {
  const matches = Array.from(normalize(value).matchAll(/(?<![\d.])(\d+(?:[.,]\d+)?)\s*mm\b/g));
  const sizes = [...new Set(matches.map(match => Number(match[1].replace(',', '.'))))];
  return sizes.length === 1 ? sizes[0] : undefined;
}

export function compareMaterial(material: MaterialRow, stash: MaterialStash): { label: string; detail?: string } {
  if (material.kind === 'hook') {
    const size = hookMm(material.item + ' ' + material.amount);
    if (size === undefined) return { label: 'Check by hand', detail: 'Enter one size in mm to match your hooks.' };
    return stash.hooks.some(hook => hookMm(hook) === size)
      ? { label: 'In stash' }
      : { label: 'Not listed', detail: `${size} mm hook not listed in your stash.` };
  }
  if (material.kind === 'yarn') {
    const name = normalize(material.item);
    const exact = stash.yarns.filter(yarn => normalize(yarn.name) === name);
    const match = exact.length ? exact : stash.yarns.filter(yarn => {
      const weight = yarn.weight && normalize(yarn.weight);
      return weight && name.split(/[^a-z0-9 ]+/).some(part => ` ${part.trim()} `.includes(` ${weight} `));
    });
    if (!match.length) return { label: 'No stash match', detail: 'Compare the yarn weight and fibre before substituting.' };
    const list = match.slice(0, 3).map(y => y.yards > 0 ? `${y.name} (${y.yards} yd)` : y.name).join(', ');
    return { label: 'Possible match', detail: `${list}. Check fibre, colour, and amount.` };
  }
  return { label: 'Check by hand', detail: 'Notions aren’t tracked in Stash.' };
}
