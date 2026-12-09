import { Printer } from 'lucide-react';
import { useState } from 'react';
import { formatKg, formatM3, formatMoney } from '../lib/format';
import type { CabinetFlightDetail } from '../lib/cabinet';

const jsonHeaders = { 'content-type': 'application/json', accept: 'application/json' };

export default function FlightDesk({ initial }: { initial: CabinetFlightDetail }) {
  const [flight, setFlight] = useState(initial);
  const [toast, setToast] = useState('');
  const [pendingId, setPendingId] = useState<number | null>(null);

  async function reload(message: string) {
    const response = await fetch(`/api/cabinet/flights/${flight.id}`, { headers: { accept: 'application/json' } });
    const data = await response.json();
    if (response.ok) setFlight(data as CabinetFlightDetail);
    setToast(message);
  }

  async function cancel(orderId: number) {
    setPendingId(orderId);
    try {
      const response = await fetch(`/api/cabinet/orders/${orderId}/cancel`, {
        method: 'POST',
        headers: jsonHeaders,
      });
      const data = await response.json();
      if (!response.ok) {
        setToast(typeof data.error === 'string' ? data.error : 'Не удалось отменить заявку.');
        return;
      }
      await reload(typeof data.message === 'string' ? data.message : 'Заявка отменена. Вес и объём вернулись на рейс.');
    } finally {
      setPendingId(null);
    }
  }

  async function transfer(orderId: number, flightId: number) {
    setPendingId(orderId);
    try {
      const response = await fetch(`/api/cabinet/orders/${orderId}/transfer`, {
        method: 'POST',
        headers: jsonHeaders,
        body: JSON.stringify({ flightId }),
      });
      const data = await response.json();
      await reload(typeof data.message === 'string' ? data.message : 'Готово.');
    } finally {
      setPendingId(null);
    }
  }

  return (
    <article>
      <a className="no-print text-sm text-tide underline" href="/cabinet">Все рейсы</a>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-muted">Погрузочный лист</p>
          <h1 className="font-display text-4xl font-semibold tracking-tight">{flight.directionName}</h1>
          <p className="mt-1">центр — {flight.center}</p>
          <p className="mt-1" data-testid="flight-when">{flight.whenLabel} по Якутску{flight.upcoming ? '' : ' · рейс уже ушёл'}</p>
        </div>
        <button className="no-print inline-flex h-10 items-center gap-2 rounded-lg border border-line bg-white px-3 text-sm" type="button" onClick={() => window.print()}>
          <Printer className="h-4 w-4" aria-hidden="true" />
          Печать
        </button>
      </div>

      {toast && (
        <p className="rise mt-4 rounded-xl border border-moss/30 bg-white px-4 py-3 text-sm" role="status" data-testid="flash">
          {toast}
        </p>
      )}

      <section className="mt-6 rounded-3xl border border-line bg-white p-5 shadow-sm">
        <p data-testid="limiting">{flight.limitingText}</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Meter label={`Вес ${flight.weightPercent} из ${formatKg(flight.capacityGrams)}`} free={`свободно ${formatKg(flight.freeGrams)}`} bar={flight.weightBar} testId="free-kg" />
          <Meter label={`Объём ${flight.volumePercent} из ${formatM3(flight.capacityCm3)}`} free={`свободно ${formatM3(flight.freeCm3)}`} bar={flight.volumeBar} testId="free-m3" />
        </div>
      </section>

      <h2 className="mt-8 font-display text-2xl font-semibold">Заявки</h2>
      {flight.orders.length === 0 && <p className="mt-2 text-muted">На этот рейс ещё ничего не подтверждали.</p>}
      <div className="mt-4 grid gap-4">
        {flight.orders.map((order) => (
          <section key={order.id} className="rounded-3xl border border-line bg-white p-5 shadow-sm" data-testid={`order-${order.publicNumber}`}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-display text-2xl font-semibold">{order.publicNumber}</h3>
              <span className={order.status === 'confirmed' ? 'rounded-full bg-moss/10 px-2.5 py-1 text-sm text-moss' : 'rounded-full bg-sand px-2.5 py-1 text-sm text-muted'}>
                {order.statusLabel}
              </span>
            </div>
            {order.isSeedHold && (
              <p className="mt-2 text-sm text-copper">Учебная загрузка сценария. Пока показываете, почему ближний рейс не подходит, её лучше не отменять.</p>
            )}
            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-muted">Заказчик</dt>
                <dd data-testid="customer-name">{order.customerName}</dd>
              </div>
              <div>
                <dt className="text-muted">Контакт</dt>
                <dd data-testid="customer-contact">{order.customerContact}</dd>
              </div>
              <div>
                <dt className="text-muted">Груз</dt>
                <dd>{formatKg(order.weightGrams)} · {formatM3(order.volumeCm3)}</dd>
              </div>
              <div>
                <dt className="text-muted">Сумма</dt>
                <dd>{formatMoney(order.goodsKopecks)} товары + {formatMoney(order.deliveryKopecks)} доставка = {formatMoney(order.totalKopecks)}</dd>
              </div>
            </dl>
            <ul className="mt-3 text-sm text-muted">
              {order.lines.map((line) => (
                <li key={`${order.id}-${line.name}`}>
                  {line.name} — {line.quantityLabel}{line.pieceLabel ? `, ${line.pieceLabel}` : ''}
                </li>
              ))}
            </ul>
            {order.status === 'confirmed' && (
              <div className="no-print mt-4 flex flex-col gap-3 border-t border-line pt-4 lg:flex-row lg:items-end">
                <button
                  className="h-11 rounded-xl border border-danger px-4 text-danger disabled:opacity-60"
                  type="button"
                  data-testid={`cancel-${order.publicNumber}`}
                  disabled={pendingId === order.id}
                  onClick={() => cancel(order.id)}
                >
                  {pendingId === order.id ? 'Отменяем…' : 'Отменить'}
                </button>
                {flight.transferTargets.length > 0 && (
                  <form
                    className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-end"
                    onSubmit={(event) => {
                      event.preventDefault();
                      const selected = new FormData(event.currentTarget).get('flightId');
                      void transfer(order.id, Number(selected));
                    }}
                  >
                    <label className="grid flex-1 gap-1 text-sm">
                      Перенести на другой рейс
                      <select className="h-11 rounded-xl border border-line bg-paper px-3" name="flightId" required>
                        {flight.transferTargets.map((target) => {
                          const ok = target.fitsWeight >= order.weightGrams && target.fitsVolume >= order.volumeCm3;
                          return (
                            <option key={target.id} value={target.id} disabled={!ok}>
                              {target.label} — свободно {formatKg(target.fitsWeight)} и {formatM3(target.fitsVolume)}
                              {ok ? '' : ' — не влезет'}
                            </option>
                          );
                        })}
                      </select>
                    </label>
                    <button className="h-11 rounded-xl bg-tide px-4 text-white" type="submit" disabled={pendingId === order.id}>Перенести</button>
                  </form>
                )}
              </div>
            )}
          </section>
        ))}
      </div>
    </article>
  );
}

function Meter({ label, free, bar, testId }: { label: string; free: string; bar: number; testId: string }) {
  const color = bar >= 95 ? 'bg-danger' : bar >= 80 ? 'bg-copper' : 'bg-tide';
  return (
    <div>
      <div className="flex justify-between gap-3 text-sm">
        <span>{label}</span>
        <span data-testid={testId}>{free}</span>
      </div>
      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-sand">
        <div className={`h-full ${color}`} style={{ width: `${bar}%` }} />
      </div>
    </div>
  );
}
