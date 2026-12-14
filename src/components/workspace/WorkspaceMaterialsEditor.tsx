'use client';

import { useState } from 'react';
import { saveWorkspaceMaterials } from '@/app/workspace/material-actions';
import { compareMaterial, type MaterialRow, type MaterialStash } from '@/lib/workspace/materials';

export default function WorkspaceMaterialsEditor({ videoId, initialRows, stash, storageAvailable }: {
  videoId: string; initialRows: MaterialRow[]; stash: MaterialStash | null; storageAvailable: boolean;
}) {
  const [rows, setRows] = useState(initialRows);
  const [status, setStatus] = useState('');
  const [saving, setSaving] = useState(false);
  const change = (index: number, patch: Partial<MaterialRow>) => {
    setStatus('');
    setRows(old => old.map((row, i) => i === index ? { ...row, ...patch } : row));
  };
  async function save() {
    setStatus('');
    setSaving(true);
    try {
      setStatus(await saveWorkspaceMaterials(videoId, rows) ? 'Checklist saved.' : 'Could not save this checklist. Try again.');
    } catch {
      setStatus('Could not save this checklist. Try again.');
    } finally {
      setSaving(false);
    }
  }
  return <form className="space-y-3" onSubmit={event => { event.preventDefault(); void save(); }}>
    {!stash && <p className="text-sm">Stash comparison is unavailable right now.</p>}
    {!storageAvailable && <p className="text-sm">Checklist storage is unavailable right now.</p>}
    {rows.map((row, index) => {
      const compare = stash && row.item.trim() ? compareMaterial(row, stash) : null;
      return <fieldset key={index} className="c bg-card p-3 space-y-2" disabled={saving}>
        <legend className="font-bold text-sm">Supply {index + 1}</legend>
        <div className="grid sm:grid-cols-[8rem_minmax(0,2fr)_minmax(0,1fr)] gap-2">
          <label className="text-xs">Type
            <select className="in w-full" value={row.kind} onChange={e => change(index, {kind: e.target.value as MaterialRow['kind']})}>
              <option value="yarn">Yarn</option><option value="hook">Hook</option><option value="other">Notion / other</option>
            </select>
          </label>
          <label className="text-xs">Item
            <input className="in w-full" required maxLength={120} value={row.item} placeholder="e.g. 4 mm hook" onChange={e => change(index, {item: e.target.value})} />
          </label>
          <label className="text-xs">Amount
            <input className="in w-full" maxLength={60} value={row.amount} placeholder="Not specified" onChange={e => change(index, {amount: e.target.value})} />
          </label>
        </div>
        <label className="text-xs block">Notes
          <input className="in w-full" maxLength={240} value={row.notes} onChange={e => change(index, {notes: e.target.value})} />
        </label>
        <div className="flex flex-wrap items-center justify-between gap-2">
          {compare && <p className="text-xs"><strong>{compare.label}</strong>{compare.detail && ` · ${compare.detail}`}</p>}
          <button className="tb text-xs bg-card" type="button" onClick={() => { setRows(old => old.filter((_,i) => i !== index)); setStatus(''); }}>Remove supply</button>
        </div>
      </fieldset>;
    })}
    <div className="flex flex-wrap items-center gap-2">
      <button className="tb text-xs bg-card" type="button" disabled={saving || rows.length >= 30}
        onClick={() => { setRows(old => [...old, {kind: 'other', item: '', amount: '', notes: ''}]); setStatus(''); }}>Add supply</button>
      <button className="tb text-xs bg-sage" disabled={saving || !storageAvailable || rows.some(row => !row.item.trim())}>{saving ? 'Saving…' : 'Save checklist'}</button>
      <p role="status" className="text-sm">{status}</p>
    </div>
  </form>;
}
