import { expect, test, type APIRequestContext } from '@playwright/test';

type Catalog = {
  directions: {
    id: number;
    slug: string;
    flights: { id: number; whenLong: string; departsAt: string; freeGrams: number; freeCm3: number }[];
  }[];
  products: { id: number; slug: string }[];
};

async function catalog(request: APIRequestContext): Promise<Catalog> {
  const response = await request.get('/api/catalog');
  expect(response.ok()).toBeTruthy();
  return response.json();
}

test('сценарий защиты через API: сумма, второй рейс, отмена, чужой контакт скрыт', async ({ request }) => {
  const data = await catalog(request);
  const direction = data.directions.find((item) => item.slug === 'bulunsky');
  expect(direction).toBeTruthy();
  const flights = [...direction!.flights].sort((a, b) => a.departsAt.localeCompare(b.departsAt));
  expect(flights).toHaveLength(2);
  const sunny = data.products.find((item) => item.slug === 'sunny-gold')!;
  const eggs = data.products.find((item) => item.slug === 'eggs')!;

  const body = {
    directionId: direction!.id,
    lines: [
      { type: 'product', productId: sunny.id, quantity: 2 },
      { type: 'product', productId: eggs.id, quantity: 4 },
      { type: 'custom', name: 'Запчасти', quantity: 1, weightKg: '13', volumeM3: '0,10' },
    ],
  };

  const quoteResponse = await request.post('/api/quote', { data: body });
  expect(quoteResponse.ok()).toBeTruthy();
  const quote = await quoteResponse.json();
  expect(quote.goodsKopecks).toBe(408_000);
  expect(quote.deliveryKopecks).toBe(500_000);
  expect(quote.totalKopecks).toBe(908_000);
  expect(quote.weightGrams).toBe(40_000);
  expect(quote.volumeCm3).toBe(200_000);
  expect(quote.flight.id).toBe(flights[1]!.id);
  expect(quote.skipped[0].reason).toBe('volume');

  const confirmedResponse = await request.post('/api/orders', {
    data: {
      ...body,
      customerName: 'Анна Егорова',
      customerContact: '+7 914 555-10-20',
      expectedFlightId: quote.flight.id,
    },
  });
  expect(confirmedResponse.ok()).toBeTruthy();
  const confirmed = await confirmedResponse.json();
  expect(confirmed.result).toBe('confirmed');
  expect(confirmed.order.publicNumber).toMatch(/^SG-/);
  const raw = JSON.stringify(confirmed);
  expect(raw).not.toContain('+7 914 555-10-20');
  expect(raw).not.toContain('Анна');

  const closed = await request.get('/api/cabinet/flights');
  expect(closed.status()).toBe(401);

  const login = await request.post('/api/auth/login', {
    data: { login: 'dispatcher', password: 'sever2026' },
  });
  expect(login.ok()).toBeTruthy();

  const detail = await request.get(`/api/cabinet/flights/${flights[1]!.id}`);
  expect(detail.ok()).toBeTruthy();
  const flight = await detail.json();
  expect(flight.freeGrams).toBe(3_960_000);
  expect(flight.freeCm3).toBe(15_800_000);
  const order = flight.orders.find((item: { publicNumber: string }) => item.publicNumber === confirmed.order.publicNumber);
  expect(order.customerContact).toBe('+7 914 555-10-20');

  const cancel = await request.post(`/api/cabinet/orders/${order.id}/cancel`, { form: { ok: '1' } });
  expect(cancel.ok()).toBeTruthy();
  const after = await request.get(`/api/cabinet/flights/${flights[1]!.id}`);
  const restored = await after.json();
  expect(restored.freeGrams).toBe(4_000_000);
  expect(restored.freeCm3).toBe(16_000_000);

  const again = await request.post(`/api/cabinet/orders/${order.id}/cancel`, { form: { ok: '1' } });
  expect(again.ok()).toBeTruthy();
  const still = await (await request.get(`/api/cabinet/flights/${flights[1]!.id}`)).json();
  expect(still.freeGrams).toBe(4_000_000);
  expect(still.freeCm3).toBe(16_000_000);

  const pub = await request.get(`/api/orders/${confirmed.order.publicNumber}`);
  const pubText = await pub.text();
  expect(pubText).not.toContain('+7 914 555-10-20');
  expect(pubText).toContain('Отменена');
});

test('неверный пароль и выход закрывают кабинет', async ({ request }) => {
  const bad = await request.post('/api/auth/login', { data: { login: 'dispatcher', password: 'нет' } });
  expect(bad.status()).toBe(401);
  const good = await request.post('/api/auth/login', { data: { login: 'dispatcher', password: 'sever2026' } });
  expect(good.ok()).toBeTruthy();
  expect((await request.get('/api/cabinet/flights')).ok()).toBeTruthy();
  await request.post('/api/auth/logout');
  expect((await request.get('/api/cabinet/flights')).status()).toBe(401);

  const hidden = await request.get('/api/orders/SG-HOLD');
  expect(hidden.ok()).toBeTruthy();
  const text = await hidden.text();
  expect(text).not.toContain('+7 000 000-00-01');
  expect(text).not.toContain('Полярная');
});

test('две одновременные заявки на последнее место сохраняют только одну', async ({ request }) => {
  const data = await catalog(request);
  const direction = data.directions.find((item) => item.slug === 'anabarsky')!;
  await request.post('/api/auth/login', { data: { login: 'dispatcher', password: 'sever2026' } });
  const created = await request.post('/api/cabinet/flights', {
    form: { directionId: String(direction.id), departsAt: '2027-06-10T10:00' },
    maxRedirects: 0,
  });
  expect([200, 303]).toContain(created.status());
  const flights = (await (await request.get('/api/cabinet/flights')).json()).flights as { id: number; directionId: number }[];
  const flight = flights.find((item) => item.directionId === direction.id);
  expect(flight).toBeTruthy();

  const filler = await request.post('/api/orders', {
    data: {
      directionId: direction.id,
      expectedFlightId: flight!.id,
      customerName: 'Склад',
      customerContact: 'sklad@example.test',
      lines: [{ type: 'custom', name: 'Уже занято', quantity: 1, weightKg: '3900', volumeM3: '15,70' }],
    },
  });
  expect((await filler.json()).result).toBe('confirmed');

  const orderBody = {
    directionId: direction.id,
    expectedFlightId: flight!.id,
    lines: [{ type: 'custom', name: 'Последнее место', quantity: 1, weightKg: '40', volumeM3: '0,20' }],
  };
  const [left, right] = await Promise.all([
    request.post('/api/orders', { data: { ...orderBody, customerName: 'Первый', customerContact: 'one@example.test' } }),
    request.post('/api/orders', { data: { ...orderBody, customerName: 'Второй', customerContact: 'two@example.test' } }),
  ]);
  const results = [await left.json(), await right.json()];
  expect(results.filter((item) => item.result === 'confirmed')).toHaveLength(1);
  const after = await (await request.get(`/api/cabinet/flights/${flight!.id}`)).json();
  expect(after.freeGrams).toBe(60_000);
  expect(after.freeCm3).toBe(100_000);
});

test('витрина проводит сценарий защиты и кабинет показывает остатки', async ({ page }) => {
  await page.goto('/');
  // Кнопка уже есть в HTML, но обработчик появляется после гидрации острова React.
  await page.waitForFunction(() => {
    const island = document.querySelector('astro-island');
    return island !== null && !island.hasAttribute('ssr');
  });
  await page.getByTestId('direction-bulunsky').click();
  await expect(page.getByTestId('availability')).toContainText('100 кг');
  await expect(page.getByTestId('availability')).toContainText('0,15 м³');

  await page.getByTestId('qty-sunny-gold').fill('2');
  await page.getByTestId('qty-eggs').fill('4');
  await expect(page.getByTestId('pieces-eggs')).toHaveText('40 яиц');

  await page.getByTestId('custom-name').fill('Запчасти к генератору');
  await page.getByTestId('custom-weight').fill('13');
  await page.getByTestId('custom-volume').fill('0,10');

  await expect(page.getByTestId('goods-cost')).toHaveText('4 080 ₽');
  await expect(page.getByTestId('delivery-cost')).toHaveText('5 000 ₽');
  await expect(page.getByTestId('total-cost')).toHaveText('9 080 ₽');
  await expect(page.getByTestId('weight-total')).toHaveText('40 кг');
  await expect(page.getByTestId('volume-total')).toHaveText('0,20 м³');
  await expect(page.getByTestId('explanation')).toContainText('объём');
  await expect(page.getByTestId('tariff')).toContainText('по объёму');

  const catalogResponse = await page.request.get('/api/catalog');
  const data = (await catalogResponse.json()) as Catalog;
  const flights = data.directions.find((item) => item.slug === 'bulunsky')!.flights.sort((a, b) => a.departsAt.localeCompare(b.departsAt));
  await expect(page.getByTestId('flight-date')).toContainText(flights[1]!.whenLong);

  await page.getByTestId('customer-name').fill('Мария Павлова');
  await page.getByTestId('customer-contact').fill('+7 914 100-20-30');
  await page.getByTestId('confirm-order').click();
  const number = (await page.getByTestId('order-number').textContent())?.trim() ?? '';
  expect(number).toMatch(/^SG-\d+$/);
  await expect(page).toHaveURL(new RegExp(`/order/${number}`));
  await page.reload();
  await expect(page.getByTestId('order-number')).toHaveText(number);
  await expect(page.getByRole('button', { name: 'Скопировать номер' })).toBeVisible();

  await page.goto('/cabinet/login');
  await page.waitForFunction(() => {
    const island = document.querySelector('astro-island');
    return island !== null && !island.hasAttribute('ssr');
  });
  await page.getByTestId('login').fill('dispatcher');
  await page.getByTestId('password').fill('sever2026');
  await page.getByTestId('login-submit').click();
  await expect(page.getByRole('heading', { name: 'Ирина Соколова' })).toBeVisible();
  await expect(page.getByTestId('free-kg').filter({ hasText: '3 960' })).toBeVisible();
  await expect(page.getByTestId('free-m3').filter({ hasText: '15,80' })).toBeVisible();

  await page.getByTestId('flight-card').filter({ hasText: '3 960' }).click();
  await expect(page.getByTestId('customer-contact').filter({ hasText: '+7 914 100-20-30' })).toBeVisible();
  page.once('dialog', (dialog) => dialog.accept());
  await page.setViewportSize({ width: 360, height: 800 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
  await page.getByTestId(`cancel-${number}`).click();
  await expect(page.getByTestId('free-kg')).toContainText('4 000 кг');
  await expect(page.getByTestId('free-m3')).toContainText('16 м³');
  await expect(page.getByTestId('flash')).toContainText('вернулись');

  await page.goto(`/order/${number}`);
  await expect(page.getByTestId('order-number')).toHaveText(number);
  await expect(page.getByText('Отменена', { exact: true })).toBeVisible();
  await expect(page.getByText('+7 914 100-20-30')).toHaveCount(0);
});

test('поиск заявки не перезагружает страницу', async ({ page }) => {
  await page.goto('/track');
  await page.waitForFunction(() => {
    const island = document.querySelector('astro-island');
    return island !== null && !island.hasAttribute('ssr');
  });
  const documents: string[] = [];
  page.on('request', (request) => {
    if (request.resourceType() === 'document') documents.push(request.url());
  });
  await page.getByTestId('track-number').fill('SG-HOLD');
  const lookup = page.waitForResponse((response) => response.url().includes('/api/orders/SG-HOLD') && response.request().resourceType() === 'fetch');
  await page.getByRole('button', { name: 'Показать' }).click();
  await lookup;
  await expect(page.getByTestId('order-number')).toHaveText('SG-HOLD');
  expect(documents).toEqual([]);
  await page.reload();
  await expect(page.getByTestId('order-number')).toHaveText('SG-HOLD');
});

test('на узком экране количество товара меняется круглыми кнопками', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/');
  const input = page.getByTestId('qty-eggs');
  const card = page.locator('article').filter({ has: input });
  const minus = card.getByRole('button', { name: /^Меньше:/ });
  await expect(minus).toBeDisabled();
  await expect(minus).toHaveCSS('width', '44px');
  await card.getByRole('button', { name: /^Больше:/ }).click();
  await expect(input).toHaveValue('1');
  await minus.click();
  await expect(input).toHaveValue('0');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
});

test('пересчёт блокирует подтверждение, лишние строки своего груза удаляются отдельно', async ({ page }) => {
  await page.goto('/');
  await page.locator('astro-island:not([ssr])').first().waitFor();
  await page.getByTestId('direction-bulunsky').click();
  await page.getByTestId('qty-eggs').fill('2');
  await page.getByTestId('customer-name').fill('Ирина');
  await page.getByTestId('customer-contact').fill('buyer@example.org');
  const confirm = page.getByTestId('confirm-order');
  await expect(confirm).toBeEnabled();
  await page.route('**/api/quote', (route) => route.abort());
  await page.getByTestId('qty-eggs').fill('3');
  await expect(confirm).toBeDisabled();
  await expect(page.getByTestId('quote-error')).toBeVisible();
  await expect(page.getByTestId('total-cost')).toHaveCount(0);
  await page.unroute('**/api/quote');
  await page.getByRole('button', { name: 'Повторить расчёт' }).click();
  await expect(confirm).toBeEnabled();
  await page.getByTestId('custom-name').fill('Инструменты');
  const add = page.getByRole('button', { name: 'Ещё одна строка своего груза' });
  await add.click();
  await add.click();
  await page.getByRole('button', { name: 'Убрать груз 2' }).click();
  await add.click();
  await expect(page.getByLabel('Название', { exact: true })).toHaveCount(3);
  await expect(page.getByTestId('custom-name')).toHaveValue('Инструменты');
});

test('статус с главной и расчёт объёма по размерам на телефоне', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/');
  await page.getByLabel('Номер заявки').fill('sg-hold');
  await page.getByRole('button', { name: 'Отследить' }).click();
  await expect(page.getByTestId('order-number')).toHaveText('SG-HOLD');
  await page.goto('/');
  await page.locator('astro-island:not([ssr])').first().waitFor();
  const route = page.getByTestId('direction-bulunsky');
  await expect(route).toContainText('Тикси');
  await expect(route.locator('.route-date')).toContainText(/\d{2}:\d{2}/);
  await route.click();
  await page.getByRole('link', { name: 'Выбрать груз' }).click();
  await expect(page).toHaveURL(/#cargo$/);
  await page.getByTestId('custom-name').fill('Коробка');
  await page.getByTestId('custom-weight').fill('1');
  await page.getByTestId('custom-qty').fill('2');
  await page.getByText('Рассчитать по размерам').click();
  await page.getByLabel('Длина, см').fill('40');
  await page.getByLabel('Ширина, см').fill('30');
  await page.getByLabel('Высота, см').fill('0');
  await expect(page.getByRole('button', { name: 'Применить объём' })).toBeDisabled();
  await page.getByLabel('Высота, см').fill('25,5');
  await page.getByRole('button', { name: 'Применить объём' }).click();
  await expect(page.getByTestId('custom-volume')).toHaveValue('0,0306');
  await expect(page.getByTestId('volume-total')).toHaveText('0,0612 м³');
  await expect(page.locator('.step-total')).toHaveText(await page.getByTestId('total-cost').innerText());
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
});

test('фотографии продуктов открываются на телефоне без изменения заявки', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/');
  const photos = page.getByRole('button', { name: /Увеличить фото/ });
  await expect(photos).toHaveCount(4);
  for (const photo of await photos.all()) {
    await expect(photo.locator('img')).toHaveAttribute('src', /\.webp$/);
    await photo.click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect.poll(() => dialog.locator('img').first().evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
    if (await dialog.getByLabel('Фото 2').count()) {
      await dialog.getByLabel('Фото 2').click();
      await expect(dialog.getByAltText('Пшеничная мука крупным планом')).toHaveAttribute('src', '/products/flour-example.webp');
    }
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(photo).toBeFocused();
  }
  await expect(page.getByTestId('qty-flour')).toHaveValue('0');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
});
