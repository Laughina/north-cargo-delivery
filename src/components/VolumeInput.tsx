import { Ruler } from 'lucide-react';
import { useState } from 'react';
import { formatM3 } from '../lib/format';
import { parseDecimalToMinor } from '../lib/parse';

type Props = {
  first: boolean;
  value: string;
  onChange: (value: string) => void;
};

export default function VolumeInput({ first, value, onChange }: Props) {
  const [dimensions, setDimensions] = useState(['', '', '']);
  // Ввод с точностью до миллиметра. Округляем вверх до целого см³ один раз на упаковку.
  const sides = dimensions.map((side) => parseDecimalToMinor(side, 1) ?? 0);
  const cubicMm = sides[0] * sides[1] * sides[2];
  const cm3 = Number.isSafeInteger(cubicMm) ? Math.ceil(cubicMm / 1000) : 0;

  return (
    <div className="grid gap-2 sm:col-span-2">
      <label className="grid gap-1 text-sm">
        Объём одной упаковки, м³
        <input data-testid={first ? 'custom-volume' : undefined}
          className="h-11 rounded-lg border border-line bg-paper px-3" inputMode="decimal"
          placeholder="0,10" value={value} onChange={(event) => onChange(event.target.value)} />
      </label>
      <details className="volume-help">
        <summary><Ruler size={17} aria-hidden="true" /> Рассчитать по размерам</summary>
        <div className="grid grid-cols-3 gap-2">
          {['Длина', 'Ширина', 'Высота'].map((side, index) => (
            <label key={side} className="grid gap-1 text-sm">
              {side}, см
              <input inputMode="decimal" className="h-11 rounded-lg border border-line bg-white px-2"
                value={dimensions[index]} onChange={(event) => setDimensions(dimensions.map((item, i) =>
                  i === index ? event.target.value : item))} />
            </label>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm">
          <output>{cm3 ? formatM3(cm3) : 'Введите три размера в см, например 40 × 30 × 25. Допустима одна цифра после запятой.'}</output>
          <button type="button" disabled={!cm3} className="min-h-11 rounded-xl bg-tide px-4 text-white disabled:opacity-50"
            onClick={(event) => {
              onChange((cm3 / 1_000_000).toFixed(6).replace(/0+$/, '').replace(/\.$/, '').replace('.', ','));
              const details = event.currentTarget.closest('details');
              if (details) {
                details.open = false;
                details.querySelector('summary')?.focus();
              }
            }}>Применить объём</button>
        </div>
      </details>
    </div>
  );
}
