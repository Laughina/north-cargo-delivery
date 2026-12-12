import { Check, Copy } from 'lucide-react';
import { useState } from 'react';

export default function CopyNumber({ number }: { number: string }) {
  const [result, setResult] = useState<'idle' | 'copied' | 'manual'>('idle');

  async function copy() {
    try {
      await navigator.clipboard.writeText(number);
      setResult('copied');
    } catch {
      setResult('manual');
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button className="grid size-11 place-items-center rounded-full bg-ice text-tide" type="button"
        aria-label="Скопировать номер" title="Скопировать номер" onClick={copy}>
        {result === 'copied' ? <Check size={18} /> : <Copy size={18} />}
      </button>
      <span className="text-sm text-moss" role="status">{result === 'copied' && 'Скопировано'}</span>
      {result === 'manual' && (
        <input aria-label="Номер для копирования" className="w-full rounded-lg border border-line p-2" readOnly
          value={number} ref={(input) => { input?.focus(); input?.select(); }} />
      )}
    </div>
  );
}
