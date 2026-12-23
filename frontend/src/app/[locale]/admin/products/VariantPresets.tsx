import { useState } from 'react';

type Row = { name: string; options: string };
export type Preset = { name: string; variants: { name: string; options: string[] }[] };

export default function VariantPresets({ km, storeId, token, presets, setPresets, rows, apply }: {
  km: boolean; storeId: string; token: string; presets: Preset[];
  setPresets: (next: Preset[]) => void; rows: Row[]; apply: (next: Row[]) => void;
}) {
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const key = (s: string) => s.trim().toLowerCase();

  async function persist(next: Preset[]) {
    setBusy(true);
    setMessage('');
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/stores/${storeId}/variant-presets`, {
        method: 'PUT', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ presets: next }),
      });
      if (!res.ok) throw new Error();
      setPresets(await res.json());
      window.dispatchEvent(new Event('storeUpdated'));
      setName('');
      setMessage(km ? 'បានរក្សាទុក' : 'Changes saved');
    } catch {
      setMessage(km ? 'មិនអាចរក្សាទុកបាន។ សូមពិនិត្យជម្រើស។' : 'Could not save. Check your options and try again.');
    } finally { setBusy(false); }
  }

  function save() {
    const variants = rows.map(row => ({
      name: row.name.trim(), options: row.options.split(',').map(o => o.trim()).filter(Boolean),
    }));
    if (variants.some(v => !v.name || !v.options.length) || new Set(variants.map(v => key(v.name))).size !== variants.length) {
      setMessage(km ? 'សូមបំពេញឈ្មោះមិនស្ទួន និងជម្រើសនីមួយៗ' : 'Give each group a unique name and at least one option.');
      return;
    }
    const rest = presets.filter(p => key(p.name) !== key(name));
    if (rest.length !== presets.length && !confirm(km ? 'ជំនួសគំរូនេះ?' : 'Replace this saved preset?')) return;
    persist([...rest, { name: name.trim(), variants }]);
  }

  function applyPreset(p: Preset) {
    const names = new Set(p.variants.map(v => key(v.name)));
    const keep = rows.filter(r => (r.name || r.options) && !names.has(key(r.name)));
    apply([...keep, ...p.variants.map(v => ({ name: v.name, options: v.options.join(', ') }))]);
    setMessage((km ? 'បានប្រើគំរូ ' : 'Applied ') + p.name);
  }

  return <section className="rounded-xl mb-4 border border-gray-200 dark:border-gray-700 p-4 space-y-3 text-sm">
    <h3 className="font-semibold">{km ? 'គំរូជម្រើសផលិតផល' : 'Option presets'}</h3>
    {presets.map(p => <div key={p.name} className="flex flex-wrap items-center gap-3">
      <div className="flex-1 min-w-32 break-words"><strong>{p.name}</strong>
        {p.variants.map(v => <p key={v.name} className="text-xs text-gray-500 dark:text-gray-400">{v.name} · {v.options.join(', ')}</p>)}
      </div>
      <button type="button" className="min-h-10 rounded-md px-2 font-semibold text-[#F97316]" onClick={() => applyPreset(p)}>{km ? 'ប្រើគំរូ' : 'Apply'}</button>
      <button type="button" disabled={busy} className="min-h-10 rounded-md px-2 text-gray-500" onClick={() => {
        if (confirm((km ? 'លុបគំរូ ' : 'Delete preset ') + p.name + '?')) persist(presets.filter(item => item !== p));
      }}>{km ? 'លុប' : 'Delete'}</button>
    </div>)}
    {rows.length ? <div className="flex flex-wrap gap-2">
      <input value={name} maxLength={100} onChange={e => setName(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter') e.preventDefault(); }}
        placeholder={km ? 'ឈ្មោះគំរូ (ឧ. ខ្សែនាឡិកា)' : 'Preset name (e.g. Watch bands)'}
        className="bg-transparent border dark:border-gray-600 px-3 py-2 flex-1 min-w-0 w-full" />
      <button type="button" disabled={busy || !name.trim()} onClick={save} className="min-h-11 w-full rounded-md bg-gray-900 px-3 py-2 text-white disabled:opacity-50 dark:bg-gray-700 sm:w-auto">
        {km ? 'រក្សាទុកជាគំរូ' : 'Save current options'}
      </button>
    </div> : <p className="text-xs text-gray-500">{km ? 'បន្ថែមជម្រើសដើម្បីរក្សាទុកជាគំរូសម្រាប់ផលិតផលផ្សេងទៀត។' : 'Add options to save them for other products.'}</p>}
    <p role="status" className="text-xs">{message}</p>
  </section>;
}
