import { CalendarPlus, Package, PlaneTakeoff, Scale } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { formatKg, formatM3 } from '../lib/format';
import type { CabinetFlight } from '../lib/cabinet';

type Direction = { id: number; name: string };

type Props = {
  initialFlights: CabinetFlight[];
  directions: Direction[];
  suggested: string;
};

const jsonHeaders = { 'content-type': 'application/json', accept: 'application/json' };

export default function CabinetBoard({ initialFlights, directions, suggested }: Props) {
  const [flights, setFlights] = useState(initialFlights);
  const [directionId, setDirectionId] = useState(String(directions[0]?.id ?? ''));
  const [when, setWhen] = useState(suggested);
  const [toast, setToast] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const [query, setQuery] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const search = query.trim().toLocaleLowerCase('ru');
  const visible = flights.filter((flight) =>
    `${flight.directionName} ${flight.center} ${flight.whenLabel}`.toLocaleLowerCase('ru').includes(search),
  );

  const upcoming = flights.filter((flight) => flight.upcoming).length;
  const orders = flights.reduce((sum, flight) => sum + flight.orderCount, 0);

  async function refresh() {
    const response = await fetch('/api/cabinet/flights', { headers: { accept: 'application/json' } });
    const data = await response.json();
    if (response.ok) setFlights(data.flights as CabinetFlight[]);
  }

  async function createFlight(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setError('');
    setToast('');
    try {
      const response = await fetch('/api/cabinet/flights', {
        method: 'POST',
        headers: jsonHeaders,
        body: JSON.stringify({ directionId: Number(directionId), departsAt: when }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(typeof data.error === 'string' ? data.error : 'Рейс не создан.');
        return;
      }
      setToast(typeof data.message === 'string' ? data.message : 'Рейс создан.');
      await refresh();
      setQuery('');
      setFormOpen(false);
    } catch {
      setError('Нет связи с сервером.');
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="mt-5 grid items-start gap-4 lg:grid-cols-[20rem_minmax(0,1fr)] lg:gap-6">
      <button className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-tide text-white lg:hidden"
        type="button" aria-expanded={formOpen} aria-controls="new-flight" onClick={() => setFormOpen(!formOpen)}>
        <CalendarPlus size={18} aria-hidden="true" />
        {formOpen ? 'Свернуть форму' : 'Новый рейс'}
      </button>
      <form id="new-flight" className={`no-print rounded-3xl border border-line bg-white p-5 shadow-sm ${formOpen ? '' : 'max-lg:hidden'}`} onSubmit={createFlight}>
        <h2 className="flex items-center gap-2 font-display text-2xl font-semibold">
          <CalendarPlus className="h-5 w-5 text-tide" aria-hidden="true" />
          Новый рейс
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          Время указывайте по Якутску. На одно направление нельзя поставить два рейса ближе чем на 7 суток. Вместимость всегда 4 000 кг и 16 м³.
        </p>
        <label className="mt-4 grid gap-1 text-sm">
          Направление
          <select className="h-11 rounded-xl border border-line bg-paper px-3" name="directionId" required data-testid="flight-direction" value={directionId} onChange={(event) => setDirectionId(event.target.value)}>
            {directions.map((direction) => (
              <option key={direction.id} value={direction.id}>{direction.name}</option>
            ))}
          </select>
        </label>
        <label className="mt-3 grid gap-1 text-sm">
          Отправление, Якутск
          <input className="h-11 rounded-xl border border-line bg-paper px-3" type="datetime-local" name="departsAt" required value={when} data-testid="flight-when" onChange={(event) => setWhen(event.target.value)} />
        </label>
        {error && <p className="mt-3 rounded-xl bg-danger/10 px-3 py-2 text-sm text-danger" role="alert">{error}</p>}
        <button className="mt-4 h-11 w-full rounded-xl bg-copper font-medium text-white" type="submit" disabled={pending}>
          {pending ? 'Сохраняем…' : 'Открыть рейс'}
        </button>
      </form>

      <section>
        <div className="flight-stats grid grid-cols-3 gap-2 sm:gap-3">
          <Stat icon={PlaneTakeoff} label="Предстоящие рейсы" value={String(upcoming)} />
          <Stat icon={Package} label="Заявок в списке" value={String(orders)} />
          <Stat icon={Scale} label="Лимит рейса" value="4 000 кг" hint="и 16 м³" />
        </div>
        {toast && (
          <p className="rise mt-4 rounded-xl border border-moss/30 bg-white px-4 py-3 text-sm" role="status" data-testid="flash">
            {toast}
          </p>
        )}
        <h2 className="mt-6 font-display text-2xl font-semibold">Рейсы</h2>
        {flights.length > 0 && (
          <input type="search" value={query} onChange={(event) => setQuery(event.target.value)}
            aria-label="Поиск рейсов" placeholder="Улус, центр или дата"
            className="mt-3 h-12 w-full rounded-xl border border-line bg-white px-4" />
        )}
        {flights.length > 0 && !visible.length && <p className="mt-4 text-muted">По вашему запросу рейсов нет.</p>}
        {flights.length === 0 && (
          <div className="mt-3 rounded-2xl border border-dashed border-line bg-white p-6 text-muted">
            Пока нет рейсов. Выберите направление и укажите дату первого отправления.
          </div>
        )}
        <div className="mt-4 grid gap-3">
          {visible.map((flight) => (
            <a key={flight.id} href={`/cabinet/flights/${flight.id}`} className="block rounded-3xl border border-line bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow" data-testid="flight-card">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-medium">{flight.directionName}</h3>
                <span className="text-sm text-copper">{flight.center}</span>
              </div>
              <p className="mt-1 flex flex-wrap items-center gap-2">
                <span>{flight.whenLabel}{flight.upcoming ? '' : ' · уже ушёл'}</span>
                <span className={flight.upcoming ? 'rounded-full bg-ice px-2 py-0.5 text-xs text-tide' : 'rounded-full bg-sand px-2 py-0.5 text-xs text-muted'}>
                  {flight.upcoming ? 'Набор груза' : 'Отправлен'}
                </span>
              </p>
              <p className="mt-3 text-sm text-muted">{flight.limitingText}</p>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <Meter label={`Вес ${flight.weightPercent}`} free={`свободно ${formatKg(flight.freeGrams)}`} bar={flight.weightBar} testId="free-kg" />
                <Meter label={`Объём ${flight.volumePercent}`} free={`свободно ${formatM3(flight.freeCm3)}`} bar={flight.volumeBar} testId="free-m3" />
              </div>
              <p className="mt-3 text-sm text-muted">Заявок: {flight.orderCount}. Занято {formatKg(flight.reservedGrams)} и {formatM3(flight.reservedCm3)}.</p>
            </a>
          ))}
        </div>
      </section>
    </div>
  );
}

function Stat({ icon: Icon, label, value, hint }: { icon: typeof Package; label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-2xl border border-line bg-white p-4 shadow-sm">
      <p className="flex items-center gap-2 text-sm text-muted">
        <Icon className="h-4 w-4 text-tide" aria-hidden="true" />
        {label}
      </p>
      <p className="mt-2 font-display text-2xl font-semibold">{value}</p>
      {hint && <p className="text-sm text-muted">{hint}</p>}
    </div>
  );
}

function Meter({ label, free, bar, testId }: { label: string; free: string; bar: number; testId: string }) {
  const color = bar >= 95 ? 'bg-danger' : bar >= 80 ? 'bg-copper' : 'bg-tide';
  return (
    <div>
      <div className="flex justify-between gap-2 text-sm">
        <span>{label}</span>
        <span data-testid={testId}>{free}</span>
      </div>
      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-sand">
        <div className={`h-full ${color} transition-[width] duration-500`} style={{ width: `${bar}%` }} />
      </div>
    </div>
  );
}
