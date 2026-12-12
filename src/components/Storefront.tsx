import { Box, CalendarClock, MapPin, Minus, Package, Plus, Scale, Snowflake, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { formatKg, formatM3, formatMoney, quantityLabel } from '../lib/format';
import { go } from '../lib/go';
import type { DirectionDTO, ProductDTO, QuoteDTO } from '../lib/types';

type CustomDraft = {
  key: string;
  name: string;
  quantity: number;
  weightKg: string;
  volumeM3: string;
};

type Props = {
  directions: DirectionDTO[];
  products: ProductDTO[];
};

function emptyCustom(key = 'main'): CustomDraft {
  return { key, name: '', quantity: 1, weightKg: '', volumeM3: '' };
}

export default function Storefront({ directions, products }: Props) {
  const [directionId, setDirectionId] = useState<number | null>(null);
  const [quantities, setQuantities] = useState<Record<number, number>>({});
  const [customs, setCustoms] = useState<CustomDraft[]>([emptyCustom()]);
  const [customerName, setCustomerName] = useState('');
  const [customerContact, setCustomerContact] = useState('');
  const [banner, setBanner] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState(0);
  const nextRow = useRef(1);

  const draft = useMemo(() => {
    if (!directionId) return null;
    const lines: unknown[] = [];
    for (const product of products) {
      const quantity = quantities[product.id] ?? 0;
      if (quantity > 0) lines.push({ type: 'product', productId: product.id, quantity });
    }
    for (const custom of customs) {
      const touched = custom.name.trim() || custom.weightKg.trim() || custom.volumeM3.trim();
      if (!touched) continue;
      lines.push({
        type: 'custom',
        name: custom.name,
        quantity: custom.quantity,
        weightKg: custom.weightKg,
        volumeM3: custom.volumeM3,
      });
    }
    if (lines.length === 0) return null;
    return { directionId, lines };
  }, [customs, directionId, products, quantities]);

  const [calculation, setCalculation] = useState<{
    draft: typeof draft;
    quote?: QuoteDTO;
    error?: string;
    reconfirm?: boolean;
  } | null>(null);
  const current = calculation?.draft === draft ? calculation : null;
  const quote = current?.quote;
  const quoting = draft && !current;

  useEffect(() => {
    setBanner(null);
    if (!draft) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch('/api/quote', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(draft),
          signal: controller.signal,
        });
        const data = await response.json();
        if (controller.signal.aborted) return;
        if (response.ok) setCalculation({ draft, quote: data });
        else setCalculation({ draft, error: data.error || 'Не удалось посчитать заявку.' });
      } catch {
        if (!controller.signal.aborted) setCalculation({ draft, error: 'Нет связи с сервером.' });
      }
    }, 200);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [draft, retry]);

  const direction = directions.find((item) => item.id === directionId) ?? null;
  const step = quote ? 3 : directionId ? 2 : 1;
  const name = customerName.trim().replace(/\s+/g, ' ');
  const contact = customerContact.trim().replace(/\s+/g, ' ');
  const [touched, setTouched] = useState({ name: false, contact: false });

  async function confirmOrder() {
    if (!draft || !quote?.flight || busy || name.length < 2 || contact.length < 5) return;
    setBusy(true);
    setBanner(null);
    try {
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          ...draft,
          customerName: name,
          customerContact: contact,
          expectedTotalKopecks: quote.totalKopecks,
          expectedFlightId: quote.flight.id,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setBanner(typeof data.error === 'string' ? data.error : 'Заявку не удалось сохранить.');
        return;
      }
      if (data.result === 'confirmed') {
        const path = `/order/${encodeURIComponent(data.order.publicNumber)}?created=1`;
        await go(path, 'replace').catch(() => window.location.replace(path));
      } else {
        setCalculation({ draft, quote: data.quote, reconfirm: data.result === 'reconfirm' });
        setBanner(typeof data.message === 'string' ? data.message : 'Подтвердите дату ещё раз.');
      }
    } catch {
      setBanner('Нет связи с сервером.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <fieldset disabled={busy} className="storefront grid min-w-0 gap-5 lg:gap-8">
      <section className="rise overflow-hidden rounded-3xl bg-tide text-white shadow-sm">
        <div className="grid gap-5 p-5 md:grid-cols-[1.2fr_1fr] md:p-8 lg:p-10">
          <div>
            <p className="inline-flex items-center gap-2 text-sm text-white/70">
              <Snowflake className="h-4 w-4" aria-hidden="true" />
              Якутск · северные улусы
            </p>
            <h1 className="mt-2 max-w-xl font-display text-3xl font-semibold leading-tight tracking-tight lg:text-5xl">
              Груз в северные улусы раз в неделю
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/85 md:text-base">
              Выберите улус и укажите груз. Покажем ближайший рейс и рассчитаем доставку по весу и объёму.
            </p>
          </div>
          <dl className="grid grid-cols-3 content-end gap-1.5 sm:gap-3">
            {[
              { label: 'Вес', value: '4 000 кг', icon: Scale },
              { label: 'Отсек', value: '16 м³', icon: Box },
              { label: 'Ритм', value: '7 дней', icon: CalendarClock },
            ].map((fact) => (
              <div key={fact.label} className="rounded-xl bg-white/10 px-2 py-2 lg:p-4">
                <dt className="flex items-center gap-2 text-xs text-white/70">
                  <fact.icon className="h-3.5 w-3.5" aria-hidden="true" />
                  {fact.label}
                </dt>
                <dd className="mt-1 whitespace-nowrap font-display text-sm font-semibold lg:text-xl">{fact.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <ol className="application-steps grid grid-cols-3 gap-1 sm:gap-3" aria-label="Шаги заявки">
        {[
          { id: 'destination', label: 'Куда', icon: MapPin },
          { id: 'cargo', label: 'Груз', icon: Package },
          { id: 'checkout', label: 'Итого', icon: Scale },
        ].map((item, index) => (
          <li key={item.id}>
            <a href={`#${item.id}`} aria-current={step === index + 1 ? 'step' : undefined}>
              <item.icon className="size-4" aria-hidden="true" />
              {item.label}
            </a>
          </li>
        ))}
      </ol>

      <section id="destination">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
          <h2 className="font-display text-2xl font-semibold">1. Куда везти</h2>
          <p className="text-sm text-muted">Остатки на момент открытия страницы</p>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {directions.map((item) => {
            const selected = item.id === directionId;
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`direction-${item.slug}`}
                aria-pressed={selected}
                onClick={() => setDirectionId(item.id)}
                className={
                  selected
                    ? 'rounded-2xl border border-tide bg-white p-4 text-left shadow-sm ring-1 ring-tide transition'
                    : 'rounded-2xl border border-line bg-white p-4 text-left transition hover:-translate-y-0.5 hover:border-tide/30 hover:shadow-sm'
                }
              >
                <span className="flex items-start justify-between gap-2">
                  <span className="font-medium">{item.name}</span>
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-tide" aria-hidden="true" />
                </span>
                <span className="mt-1 block text-sm text-copper-2">центр — {item.center}</span>
                <span className="mt-2 block text-sm leading-relaxed text-muted max-sm:hidden">{item.summary}</span>
                {selected && (
                  <ul className="mt-3 space-y-1 border-t border-line pt-3 text-sm">
                    {item.flights.length === 0 && <li>Рейсов пока нет. Их открывает диспетчер.</li>}
                    {item.flights.map((flight) => (
                      <li key={flight.id}>
                        {flight.whenLabel}: свободно {formatKg(flight.freeGrams)} и {formatM3(flight.freeCm3)}
                      </li>
                    ))}
                  </ul>
                )}
              </button>
            );
          })}
        </div>
      </section>

      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="grid gap-8">
          <section id="cargo">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-2xl font-semibold">2. Что везти</h2>
              <a href="#custom" className="inline-flex min-h-11 items-center text-sm text-tide underline underline-offset-4">Свой груз ↓</a>
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {products.map((product) => {
                const quantity = quantities[product.id] ?? 0;
                return (
                  <article key={product.id} className="product-card flex min-w-0 flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-sm">
                    <img src={product.imageUrl} alt="" className="h-44 w-full bg-ice object-contain p-3" />
                    <div className="flex flex-1 flex-col p-4">
                      <h3 className="font-display text-lg font-semibold leading-snug">{product.name}</h3>
                      <p className="mt-1 text-sm leading-relaxed text-muted">{product.summary}</p>
                      <p className="mt-auto pt-4 text-sm">
                        {formatKg(product.weightGrams)} · {formatM3(product.volumeCm3)} · {product.saleOne}
                      </p>
                      <p className="mt-1 font-display text-2xl font-semibold">{formatMoney(product.priceKopecks)}</p>
                      <div className="mt-3 flex items-center gap-2">
                        <button
                          type="button"
                          className="grid size-11 shrink-0 place-items-center rounded-full border border-line bg-paper hover:bg-ice disabled:opacity-40"
                          onClick={() => setQuantities((prev) => ({ ...prev, [product.id]: Math.max(0, (prev[product.id] ?? 0) - 1) }))}
                          disabled={quantity === 0}
                          aria-label={`Меньше: ${product.name}`}
                        >
                          <Minus className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <QuantityInput
                          minimum={0}
                          data-testid={`qty-${product.slug}`}
                          className="h-11 w-14 rounded-lg border border-line bg-paper text-center"
                          inputMode="numeric"
                          aria-label={`Количество, ${product.saleMany}`}
                          value={quantity}
                          onQuantity={(value) => setQuantities((prev) => ({ ...prev, [product.id]: value }))}
                        />
                        <button
                          type="button"
                          className="grid size-11 shrink-0 place-items-center rounded-full border border-line bg-paper hover:bg-ice disabled:opacity-40"
                          onClick={() => setQuantities((prev) => ({ ...prev, [product.id]: Math.min(1000, (prev[product.id] ?? 0) + 1) }))}
                          disabled={quantity === 1000}
                          aria-label={`Больше: ${product.name}`}
                        >
                          <Plus className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <div className="min-w-0 leading-snug">
                          <span className="text-sm text-muted">{quantityLabel(quantity, product.saleOne, product.saleFew, product.saleMany)}</span>
                          {product.piecesPerUnit > 1 && product.pieceOne && product.pieceFew && product.pieceMany && (
                            <p className="text-sm font-medium" data-testid={`pieces-${product.slug}`}>
                              {quantityLabel(quantity * product.piecesPerUnit, product.pieceOne, product.pieceFew, product.pieceMany)}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>

          <section id="custom" className="rounded-2xl border border-line bg-white p-4 shadow-sm md:p-5">
            <h2 className="font-display text-2xl font-semibold">Свой груз</h2>
            <p className="mt-1 text-sm text-muted">
              Название, число упаковок, вес и объём одной упаковки. Цена товара не считается — только доставка. Пустую строку можно не заполнять.
            </p>
            <div className="mt-4 grid gap-4">
              {customs.map((custom, index) => (
                <div key={custom.key} className="grid min-w-0 gap-3 border-t border-line pt-3 sm:grid-cols-2">
                  {(customs.length > 1 || custom.name || custom.weightKg || custom.volumeM3 || custom.quantity !== 1) && (
                    <div className="flex items-center justify-between sm:col-span-2">
                      <span className="text-sm font-medium">Груз {index + 1}</span>
                      <button type="button" className="grid size-11 place-items-center rounded-full bg-paper text-danger hover:bg-red-50"
                        title="Убрать груз" aria-label={`Убрать груз ${index + 1}`}
                        onClick={() => setCustoms((rows) => rows.length === 1 ? [emptyCustom()] : rows.filter((row) => row.key !== custom.key))}>
                        <Trash2 size={18} aria-hidden="true" />
                      </button>
                    </div>
                  )}
                  <label className="grid gap-1 text-sm sm:col-span-2">
                    Название
                    <input
                      data-testid={index === 0 ? 'custom-name' : undefined}
                      className="h-11 rounded-lg border border-line bg-paper px-3"
                      value={custom.name}
                      maxLength={200}
                      placeholder="Например, запчасти к генератору"
                      onChange={(event) => updateCustom(setCustoms, custom.key, { name: event.target.value })}
                    />
                  </label>
                  <label className="grid gap-1 text-sm">
                    Число упаковок
                    <QuantityInput
                      minimum={1}
                      data-testid={index === 0 ? 'custom-qty' : undefined}
                      className="h-11 rounded-lg border border-line bg-paper px-3"
                      inputMode="numeric"
                      value={custom.quantity}
                      onQuantity={(quantity) => updateCustom(setCustoms, custom.key, { quantity })}
                    />
                  </label>
                  <label className="grid gap-1 text-sm">
                    Вес одной упаковки, кг
                    <input
                      data-testid={index === 0 ? 'custom-weight' : undefined}
                      className="h-11 rounded-lg border border-line bg-paper px-3"
                      inputMode="decimal"
                      placeholder="13"
                      value={custom.weightKg}
                      onChange={(event) => updateCustom(setCustoms, custom.key, { weightKg: event.target.value })}
                    />
                  </label>
                  <label className="grid gap-1 text-sm">
                    Объём одной упаковки, м³
                    <input
                      data-testid={index === 0 ? 'custom-volume' : undefined}
                      className="h-11 rounded-lg border border-line bg-paper px-3"
                      inputMode="decimal"
                      placeholder="0,10"
                      value={custom.volumeM3}
                      onChange={(event) => updateCustom(setCustoms, custom.key, { volumeM3: event.target.value })}
                    />
                  </label>
                </div>
              ))}
              <button type="button" className="inline-flex min-h-11 items-center gap-2 justify-self-start text-sm font-medium text-tide"
                disabled={customs.length >= 30}
                onClick={() => {
                  const row = emptyCustom(`extra-${nextRow.current++}`);
                  setCustoms((rows) => [...rows, row]);
                }}>
                <Plus size={18} aria-hidden="true" />
                Ещё одна строка своего груза
              </button>
            </div>
          </section>
        </div>

        <aside id="checkout" className="grid gap-4 lg:sticky lg:top-20">
          <section className="rounded-3xl border border-line bg-white p-5 shadow-sm">
            <h2 className="font-display text-2xl font-semibold">3. Дата и сумма</h2>
            {!direction && <p className="mt-3 text-sm text-muted">Сначала выберите улус — от него зависит рейс.</p>}
            {direction && !draft && <p className="mt-3 text-sm text-muted">Добавьте товар или свой груз. Сумма появится здесь.</p>}
            {quoting && (
              <div className="mt-4 grid gap-2" aria-busy="true" aria-live="polite">
                <div className="h-3 w-2/3 animate-pulse rounded bg-line" />
                <div className="h-3 w-1/2 animate-pulse rounded bg-line" />
                <p className="text-sm text-muted">Рассчитываем стоимость и дату…</p>
              </div>
            )}
            {current?.error && (
              <div className="mt-3 text-sm" role="alert">
                <p className="text-danger" data-testid="quote-error">{current.error}</p>
                <button type="button" className="min-h-11 text-tide underline" onClick={() => {
                  setCalculation(null);
                  setRetry((value) => value + 1);
                }}>Повторить расчёт</button>
              </div>
            )}
            {quote && (
              <div className="mt-4 grid gap-3 text-sm">
                <p className="font-medium">{direction?.name} · {direction?.center}</p>
                <ul className="divide-y divide-line">
                  {quote.lines.map((line, index) => (
                    <li key={index} className="py-2">
                      <span className="block">{line.name}</span>
                      <span className="text-muted">
                        {line.quantityLabel}
                        {line.pieceLabel ? ` · ${line.pieceLabel}` : ''} · {formatKg(line.weightGrams)} · {formatM3(line.volumeCm3)}
                      </span>
                    </li>
                  ))}
                </ul>
                <dl className="grid grid-cols-[1fr_auto] items-baseline gap-x-3 gap-y-2">
                  <dt className="text-muted">Вес</dt>
                  <dd className="text-right" data-testid="weight-total">{formatKg(quote.weightGrams)}</dd>
                  <dt className="text-muted">Объём</dt>
                  <dd className="text-right" data-testid="volume-total">{formatM3(quote.volumeCm3)}</dd>
                  <dt className="text-muted">Товары</dt>
                  <dd className="text-right" data-testid="goods-cost">{formatMoney(quote.goodsKopecks)}</dd>
                  <dt className="text-muted">Доставка</dt>
                  <dd className="text-right" data-testid="delivery-cost">{formatMoney(quote.deliveryKopecks)}</dd>
                  <dt className="border-t border-line pt-3 font-medium">Итого</dt>
                  <dd className="border-t border-line pt-3 text-right font-display text-2xl font-semibold" data-testid="total-cost">{formatMoney(quote.totalKopecks)}</dd>
                </dl>
                <p className="rounded-xl bg-sand px-3 py-2 leading-relaxed" data-testid="tariff">{quote.tariffText}</p>
                <p className="leading-relaxed" data-testid="explanation">{quote.explanation}</p>
                {quote.flight ? (
                  <p className="rounded-2xl bg-tide px-4 py-3 text-paper">
                    <span className="block text-xs text-white/70">Отправление, время Якутска</span>
                    <span className="mt-1 block font-display text-xl font-semibold" data-testid="flight-date" data-flight-id={quote.flight.id}>
                      {quote.flight.whenLong}
                    </span>
                  </p>
                ) : (
                  <p className="rounded-2xl bg-danger/10 px-4 py-3 text-danger" data-testid="no-flight">
                    Подходящего рейса нет.
                  </p>
                )}
              </div>
            )}

            <div className="mt-5 grid gap-3">
              <label className="grid gap-1 text-sm">
                Имя
                <input
                  data-testid="customer-name"
                  className="h-11 rounded-xl border border-line bg-paper px-3"
                  value={customerName}
                  autoComplete="name"
                  maxLength={120}
                  onBlur={() => setTouched((prev) => ({ ...prev, name: true }))}
                  aria-invalid={touched.name && name.length < 2}
                  onChange={(event) => setCustomerName(event.target.value)}
                />
                {touched.name && name.length < 2 && <span className="text-danger">Введите хотя бы два символа.</span>}
              </label>
              <label className="grid gap-1 text-sm">
                Телефон или другой контакт
                <input
                  data-testid="customer-contact"
                  className="h-11 rounded-xl border border-line bg-paper px-3"
                  value={customerContact}
                  maxLength={120}
                  onBlur={() => setTouched((prev) => ({ ...prev, contact: true }))}
                  aria-invalid={touched.contact && contact.length < 5}
                  onChange={(event) => setCustomerContact(event.target.value)}
                />
                {touched.contact && contact.length < 5 && <span className="text-danger">Укажите контакт длиной от пяти символов.</span>}
              </label>
              {banner && (
                <p className="rounded-xl bg-sand px-3 py-2 text-sm leading-relaxed" data-testid="banner" role="alert">
                  {banner}
                </p>
              )}
              <button
                type="button"
                data-testid="confirm-order"
                disabled={!quote?.flight || busy || name.length < 2 || contact.length < 5}
                onClick={confirmOrder}
                className="h-12 rounded-xl bg-copper font-medium text-white shadow-sm transition hover:bg-copper-2 disabled:cursor-not-allowed disabled:bg-line disabled:text-muted disabled:shadow-none"
              >
                {busy ? 'Сохраняем…' : current?.reconfirm ? 'Подтвердить изменения' : 'Подтвердить заявку'}
              </button>
              <p className="text-xs leading-relaxed text-muted">
                Дата видна до подтверждения. Если место успеют занять, сервер предложит другой рейс и попросит подтвердить его отдельно. Оплата не списывается.
              </p>
            </div>
          </section>
        </aside>
      </div>
    </fieldset>
  );
}

function updateCustom(
  setCustoms: Dispatch<SetStateAction<CustomDraft[]>>,
  key: string,
  patch: Partial<CustomDraft>,
) {
  setCustoms((rows) => rows.map((row) => (row.key === key ? { ...row, ...patch } : row)));
}

type QuantityProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> & {
  minimum: number;
  value: number;
  onQuantity: (quantity: number) => void;
};

function QuantityInput({ minimum, value, onQuantity, ...props }: QuantityProps) {
  const [empty, setEmpty] = useState(false);
  return (
    <input
      {...props}
      value={empty ? '' : value}
      onFocus={(event) => event.currentTarget.select()}
      onChange={(event) => {
        const raw = event.target.value;
        if (!/^\d*$/.test(raw)) return;
        setEmpty(!raw);
        if (raw) onQuantity(Math.min(1000, Math.max(minimum, Number(raw))));
      }}
      onBlur={() => setEmpty(false)}
      onKeyDown={(event) => {
        if (event.key === 'Enter') event.currentTarget.blur();
      }}
    />
  );
}
