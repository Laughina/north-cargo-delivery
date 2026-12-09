import { useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { formatKg, formatM3, formatMoney, quantityLabel } from '../lib/format';
import type { DirectionDTO, ProductDTO, PublicOrderDTO, QuoteDTO } from '../lib/types';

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
  const [quote, setQuote] = useState<QuoteDTO | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [quoting, setQuoting] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [order, setOrder] = useState<PublicOrderDTO | null>(null);
  const quoteRequest = useRef(0);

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

  useEffect(() => {
    if (!draft) {
      setQuote(null);
      setQuoteError(null);
      setQuoting(false);
      return;
    }
    const controller = new AbortController();
    const requestId = ++quoteRequest.current;
    setBanner(null);
    const timer = window.setTimeout(async () => {
      setQuoting(true);
      try {
        const response = await fetch('/api/quote', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(draft),
          signal: controller.signal,
        });
        const data = await response.json();
        if (requestId !== quoteRequest.current) return;
        if (!response.ok) {
          setQuote(null);
          setQuoteError(typeof data.error === 'string' ? data.error : 'Не удалось посчитать заявку.');
        } else {
          setQuote(data as QuoteDTO);
          setQuoteError(null);
        }
      } catch (error) {
        if ((error as Error).name !== 'AbortError') {
          setQuoteError('Нет связи с сервером.');
        }
      } finally {
        if (!controller.signal.aborted) setQuoting(false);
      }
    }, 200);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [draft]);

  const direction = directions.find((item) => item.id === directionId) ?? null;

  async function confirmOrder() {
    if (!draft || !quote?.flight) return;
    quoteRequest.current += 1;
    setBusy(true);
    setBanner(null);
    try {
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          ...draft,
          customerName,
          customerContact,
          expectedFlightId: quote.flight.id,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setBanner(typeof data.error === 'string' ? data.error : 'Заявку не удалось сохранить.');
        return;
      }
      if (data.result === 'confirmed') {
        setOrder(data.order as PublicOrderDTO);
        setBanner(null);
      } else {
        setQuote(data.quote as QuoteDTO);
        setBanner(typeof data.message === 'string' ? data.message : 'Подтвердите дату ещё раз.');
      }
    } catch {
      setBanner('Нет связи с сервером.');
    } finally {
      setBusy(false);
    }
  }

  function resetOrder() {
    setOrder(null);
    setQuantities({});
    setCustoms([emptyCustom()]);
    setCustomerName('');
    setCustomerContact('');
    setQuote(null);
    setBanner(null);
  }

  return (
    <div className="grid gap-8">
      <section className="overflow-hidden rounded-3xl bg-tide text-paper">
        <div className="grid gap-8 px-6 py-8 md:grid-cols-[1.4fr_0.8fr] md:px-10 md:py-10">
          <div>
            <p className="text-sm text-white/70">Кейс 2 · доставка из Якутска</p>
            <h1 className="mt-2 max-w-xl font-serif text-4xl leading-tight md:text-5xl">Груз в северные улусы раз в неделю</h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-white/80">
              Соберите заявку без регистрации. Сервер сам посчитает, что дороже — вес или объём — и найдёт ближайший рейс, куда груз входит целиком.
            </p>
          </div>
          <dl className="grid grid-cols-3 gap-3 self-end text-sm">
            <div className="rounded-2xl bg-white/10 p-3">
              <dt className="text-white/65">Вес</dt>
              <dd className="mt-1 font-serif text-xl">4 000 кг</dd>
            </div>
            <div className="rounded-2xl bg-white/10 p-3">
              <dt className="text-white/65">Отсек</dt>
              <dd className="mt-1 font-serif text-xl">16 м³</dd>
            </div>
            <div className="rounded-2xl bg-white/10 p-3">
              <dt className="text-white/65">Ритм</dt>
              <dd className="mt-1 font-serif text-xl">7 дней</dd>
            </div>
          </dl>
        </div>
      </section>

      <section>
        <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
          <h2 className="font-serif text-2xl">1. Куда везти</h2>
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
                    ? 'rounded-2xl border-2 border-tide bg-card p-4 text-left shadow-sm'
                    : 'rounded-2xl border border-line bg-card p-4 text-left hover:border-tide/40'
                }
              >
                <span className="block font-medium">{item.name}</span>
                <span className="mt-1 block text-sm text-copper">центр — {item.center}</span>
                <span className="mt-2 block text-sm leading-relaxed text-muted">{item.summary}</span>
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
          <section>
            <h2 className="font-serif text-2xl">2. Что везти</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {products.map((product) => {
                const quantity = quantities[product.id] ?? 0;
                return (
                  <article key={product.id} className="overflow-hidden rounded-2xl border border-line bg-card">
                    <img src={product.imageUrl} alt="" className="h-40 w-full object-cover" />
                    <div className="p-4">
                      <h3 className="font-medium leading-snug">{product.name}</h3>
                      <p className="mt-1 text-sm leading-relaxed text-muted">{product.summary}</p>
                      <p className="mt-3 text-sm">
                        {formatKg(product.weightGrams)} · {formatM3(product.volumeCm3)} · {product.saleOne}
                      </p>
                      <p className="mt-1 font-serif text-xl">{formatMoney(product.priceKopecks)}</p>
                      <div className="mt-3 flex items-center gap-2">
                        <button
                          type="button"
                          className="h-10 w-10 rounded-lg border border-line"
                          onClick={() => setQuantities((prev) => ({ ...prev, [product.id]: Math.max(0, (prev[product.id] ?? 0) - 1) }))}
                          aria-label={`Меньше: ${product.name}`}
                        >
                          −
                        </button>
                        <input
                          data-testid={`qty-${product.slug}`}
                          className="h-10 w-16 rounded-lg border border-line bg-paper text-center"
                          inputMode="numeric"
                          aria-label={`Количество, ${product.saleMany}`}
                          value={quantity}
                          onChange={(event) => {
                            const next = Number(event.target.value);
                            setQuantities((prev) => ({
                              ...prev,
                              [product.id]: Number.isInteger(next) && next > 0 ? Math.min(1000, next) : 0,
                            }));
                          }}
                        />
                        <button
                          type="button"
                          className="h-10 w-10 rounded-lg border border-line"
                          onClick={() => setQuantities((prev) => ({ ...prev, [product.id]: Math.min(1000, (prev[product.id] ?? 0) + 1) }))}
                          aria-label={`Больше: ${product.name}`}
                        >
                          +
                        </button>
                        <span className="text-sm text-muted">{quantityLabel(quantity, product.saleOne, product.saleFew, product.saleMany)}</span>
                      </div>
                      {product.piecesPerUnit > 1 && product.pieceOne && product.pieceFew && product.pieceMany && (
                        <p className="mt-2 text-sm font-medium" data-testid={`pieces-${product.slug}`}>
                          {quantityLabel(quantity * product.piecesPerUnit, product.pieceOne, product.pieceFew, product.pieceMany)}
                        </p>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>

          <section className="rounded-2xl border border-line bg-card p-4 md:p-5">
            <h2 className="font-serif text-2xl">Свой груз</h2>
            <p className="mt-1 text-sm text-muted">
              Название, число упаковок, вес и объём одной упаковки. Цена товара не считается — только доставка. Пустую строку можно не заполнять.
            </p>
            <div className="mt-4 grid gap-4">
              {customs.map((custom, index) => (
                <div key={custom.key} className="grid gap-3 sm:grid-cols-2">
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
                    <input
                      data-testid={index === 0 ? 'custom-qty' : undefined}
                      className="h-11 rounded-lg border border-line bg-paper px-3"
                      inputMode="numeric"
                      value={custom.quantity}
                      onChange={(event) => {
                        const next = Number(event.target.value);
                        updateCustom(setCustoms, custom.key, {
                          quantity: Number.isInteger(next) && next > 0 ? Math.min(1000, next) : 1,
                        });
                      }}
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
              <button type="button" className="justify-self-start text-sm text-tide underline" onClick={() => setCustoms((rows) => [...rows, emptyCustom(`extra-${rows.length}`)])}>
                Ещё одна строка своего груза
              </button>
            </div>
          </section>
        </div>

        <aside id="checkout" className="grid gap-4 lg:sticky lg:top-4">
          <section className="rounded-3xl border border-line bg-card p-5 shadow-sm">
            <h2 className="font-serif text-2xl">3. Дата и сумма</h2>
            {!direction && <p className="mt-3 text-sm text-muted">Сначала выберите улус — от него зависит рейс.</p>}
            {direction && !draft && <p className="mt-3 text-sm text-muted">Добавьте товар или свой груз. Сумму посчитает сервер.</p>}
            {quoting && <p className="mt-3 text-sm text-muted">Считаем на сервере…</p>}
            {quoteError && <p className="mt-3 text-sm text-danger" data-testid="quote-error">{quoteError}</p>}
            {quote && (
              <div className="mt-4 grid gap-3 text-sm">
                <ul className="divide-y divide-line">
                  {quote.lines.map((line) => (
                    <li key={`${line.name}-${line.quantityLabel}`} className="py-2">
                      <span className="block">{line.name}</span>
                      <span className="text-muted">
                        {line.quantityLabel}
                        {line.pieceLabel ? ` · ${line.pieceLabel}` : ''} · {formatKg(line.weightGrams)} · {formatM3(line.volumeCm3)}
                      </span>
                    </li>
                  ))}
                </ul>
                <dl className="grid grid-cols-2 gap-y-2">
                  <dt className="text-muted">Вес</dt>
                  <dd className="text-right" data-testid="weight-total">{formatKg(quote.weightGrams)}</dd>
                  <dt className="text-muted">Объём</dt>
                  <dd className="text-right" data-testid="volume-total">{formatM3(quote.volumeCm3)}</dd>
                  <dt className="text-muted">Товары</dt>
                  <dd className="text-right" data-testid="goods-cost">{formatMoney(quote.goodsKopecks)}</dd>
                  <dt className="text-muted">Доставка</dt>
                  <dd className="text-right" data-testid="delivery-cost">{formatMoney(quote.deliveryKopecks)}</dd>
                  <dt className="font-medium">Итого</dt>
                  <dd className="text-right font-serif text-2xl" data-testid="total-cost">{formatMoney(quote.totalKopecks)}</dd>
                </dl>
                <p className="rounded-xl bg-sand px-3 py-2 leading-relaxed" data-testid="tariff">{quote.tariffText}</p>
                <p className="leading-relaxed" data-testid="explanation">{quote.explanation}</p>
                {quote.flight ? (
                  <p className="rounded-2xl bg-tide px-4 py-3 text-paper">
                    <span className="block text-xs text-white/70">Отправление, время Якутска</span>
                    <span className="mt-1 block font-serif text-xl" data-testid="flight-date" data-flight-id={quote.flight.id}>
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

            {order ? (
              <div className="mt-5 rounded-2xl border border-moss/30 bg-moss/5 p-4">
                <p className="text-sm text-moss">Заявка сохранена</p>
                <p className="mt-1 font-serif text-3xl" data-testid="order-number">{order.publicNumber}</p>
                <p className="mt-2 text-sm">
                  Рейс {order.whenLabel} по Якутску. Итог {formatMoney(order.totalKopecks)}.
                </p>
                <a className="mt-3 inline-block text-sm text-tide underline" href={`/order/${order.publicNumber}`}>
                  Открыть статус
                </a>
                <button type="button" className="mt-4 block text-sm underline" onClick={resetOrder}>
                  Новая заявка
                </button>
              </div>
            ) : (
              <div className="mt-5 grid gap-3">
                <label className="grid gap-1 text-sm">
                  Имя
                  <input
                    data-testid="customer-name"
                    className="h-11 rounded-lg border border-line bg-paper px-3"
                    value={customerName}
                    autoComplete="name"
                    onChange={(event) => setCustomerName(event.target.value)}
                  />
                </label>
                <label className="grid gap-1 text-sm">
                  Телефон или другой контакт
                  <input
                    data-testid="customer-contact"
                    className="h-11 rounded-lg border border-line bg-paper px-3"
                    value={customerContact}
                    autoComplete="tel"
                    onChange={(event) => setCustomerContact(event.target.value)}
                  />
                </label>
                {banner && (
                  <p className="rounded-xl bg-sand px-3 py-2 text-sm leading-relaxed" data-testid="banner">
                    {banner}
                  </p>
                )}
                <button
                  type="button"
                  data-testid="confirm-order"
                  disabled={!quote?.flight || quoting || busy || customerName.trim().length < 2 || customerContact.trim().length < 5}
                  onClick={confirmOrder}
                  className="h-12 rounded-xl bg-copper text-white disabled:cursor-not-allowed disabled:bg-line disabled:text-muted"
                >
                  {busy ? 'Сохраняем…' : banner ? 'Подтвердить новую дату' : 'Подтвердить заявку'}
                </button>
                <p className="text-xs leading-relaxed text-muted">
                  Дата видна до подтверждения. Если место успеют занять, сервер предложит другой рейс и попросит подтвердить его отдельно. Оплата не списывается.
                </p>
              </div>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}

function updateCustom(
  setCustoms: Dispatch<SetStateAction<CustomDraft[]>>,
  key: string,
  patch: Partial<CustomDraft>,
) {
  setCustoms((rows) => rows.map((row) => (row.key === key ? { ...row, ...patch } : row)));
}
