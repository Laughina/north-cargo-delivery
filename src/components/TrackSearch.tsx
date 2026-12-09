import { Search } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { formatKg, formatM3, formatMoney } from '../lib/format';
import type { PublicOrderDTO } from '../lib/types';

type Props = {
  initialNumber?: string;
};

export default function TrackSearch({ initialNumber = '' }: Props) {
  const [number, setNumber] = useState(initialNumber);
  const [order, setOrder] = useState<PublicOrderDTO | null>(null);
  const [missing, setMissing] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  async function lookup(event: FormEvent) {
    event.preventDefault();
    const query = number.trim();
    if (!query) return;
    setPending(true);
    setError('');
    setMissing('');
    setOrder(null);
    const history = `${window.location.pathname}?n=${encodeURIComponent(query)}`;
    window.history.replaceState(null, '', history);
    try {
      const response = await fetch(`/api/orders/${encodeURIComponent(query)}`, {
        headers: { accept: 'application/json' },
      });
      const data = await response.json();
      if (response.status === 404) {
        setMissing(query);
        return;
      }
      if (!response.ok) {
        setError(typeof data.error === 'string' ? data.error : 'Не удалось открыть заявку.');
        return;
      }
      setOrder(data as PublicOrderDTO);
    } catch {
      setError('Нет связи с сервером.');
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="mx-auto max-w-2xl">
      <p className="text-sm text-muted">Заявка</p>
      <h1 className="font-display text-4xl font-semibold tracking-tight">Статус и дата рейса</h1>
      <p className="mt-2 text-muted">
        Номер выдаётся после подтверждения, например SG-10001. Телефон заказчика здесь не показывается.
      </p>
      <form className="mt-6 flex flex-col gap-3 sm:flex-row" onSubmit={lookup}>
        <label className="grid flex-1 gap-1 text-sm">
          Номер заявки
          <input
            className="h-12 rounded-xl border border-line bg-white px-3 shadow-sm"
            value={number}
            onChange={(event) => setNumber(event.target.value)}
            data-testid="track-number"
          />
        </label>
        <button className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-tide px-5 text-white sm:self-end" type="submit" disabled={pending}>
          <Search className="h-4 w-4" aria-hidden="true" />
          {pending ? 'Ищем…' : 'Показать'}
        </button>
      </form>
      <div className="mt-6" aria-live="polite">
        {pending && (
          <div className="grid gap-2" aria-busy="true">
            <div className="h-8 w-40 animate-pulse rounded bg-line" />
            <div className="h-24 animate-pulse rounded-2xl bg-line" />
          </div>
        )}
        {error && <p className="text-danger">{error}</p>}
        {missing && <p data-testid="track-missing">Заявка {missing} не найдена.</p>}
        {order && (
          <article className="rise rounded-3xl border border-line bg-white p-5 shadow-sm md:p-8">
            <p className="text-sm text-muted">{order.status === 'cancelled' ? 'Заявка отменена' : 'Заявка в рейсе'}</p>
            <h2 className="mt-1 font-display text-3xl font-semibold" data-testid="order-number">{order.publicNumber}</h2>
            <p className="mt-3">
              <span className={order.status === 'cancelled' ? 'rounded-full bg-sand px-2.5 py-1 text-sm text-muted' : 'rounded-full bg-moss/10 px-2.5 py-1 text-sm text-moss'}>
                {order.statusLabel}
              </span>
            </p>
            <dl className="mt-6 grid gap-4 sm:grid-cols-2">
              <div>
                <dt className="text-sm text-muted">Направление</dt>
                <dd className="mt-1">{order.directionName}, {order.center}</dd>
              </div>
              <div>
                <dt className="text-sm text-muted">Отправление</dt>
                <dd className="mt-1" data-testid="departure">{order.whenLabel ? `${order.whenLabel} по Якутску` : 'Рейс не назначен'}</dd>
              </div>
              <div>
                <dt className="text-sm text-muted">Вес и объём</dt>
                <dd className="mt-1">{formatKg(order.weightGrams)} · {formatM3(order.volumeCm3)}</dd>
              </div>
              <div>
                <dt className="text-sm text-muted">Сумма</dt>
                <dd className="mt-1">{formatMoney(order.totalKopecks)}</dd>
              </div>
            </dl>
            {order.status === 'cancelled' && <p className="mt-4 text-sm text-muted">Место этой заявки возвращено в свободный остаток рейса.</p>}
            <h3 className="mt-8 font-display text-xl font-semibold">Состав</h3>
            <ul className="mt-3 divide-y divide-line">
              {order.lines.map((line) => (
                <li key={`${line.name}-${line.quantityLabel}`} className="flex items-baseline justify-between gap-4 py-3 text-sm">
                  <span>
                    {line.name}
                    <span className="text-muted"> · {line.quantityLabel}{line.pieceLabel ? ` · ${line.pieceLabel}` : ''}</span>
                  </span>
                  <span className="shrink-0 text-muted">{formatKg(line.weightGrams)} · {formatM3(line.volumeCm3)}</span>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-sm leading-relaxed text-muted">{order.tariffText}</p>
          </article>
        )}
      </div>
    </section>
  );
}
