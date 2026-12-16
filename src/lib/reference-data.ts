/** Учебный каталог. Цифры Sunny Gold и яиц заданы кейсом, остальные позиции тоже учебные. */

export type DirectionSeed = {
  slug: string;
  name: string;
  center: string;
  summary: string;
  sortOrder: number;
};

export type ProductSeed = {
  slug: string;
  name: string;
  summary: string;
  imageUrl: string;
  saleOne: string;
  saleFew: string;
  saleMany: string;
  piecesPerUnit: number;
  pieceOne: string | null;
  pieceFew: string | null;
  pieceMany: string | null;
  weightGrams: number;
  volumeCm3: number;
  priceKopecks: number;
  sortOrder: number;
};

export const directions: DirectionSeed[] = [
  {
    slug: 'bulunsky',
    name: 'Булунский улус',
    center: 'Тикси',
    summary: 'Арктическое побережье моря Лаптевых. Сборный груз из Якутска идёт в Тикси.',
    sortOrder: 1,
  },
  {
    slug: 'ust-yansky',
    name: 'Усть-Янский улус',
    center: 'Депутатский',
    summary: 'Север Якутии. Заявки на продукты и хозяйственный груз собирают до закрытия рейса.',
    sortOrder: 2,
  },
  {
    slug: 'allaikhovsky',
    name: 'Аллаиховский улус',
    center: 'Чокурдах',
    summary: 'Устье Индигирки. Продукты везут организациям и магазинам посёлка.',
    sortOrder: 3,
  },
  {
    slug: 'anabarsky',
    name: 'Анабарский национальный улус',
    center: 'Саскылах',
    summary: 'Самый северо-западный улус, долгано-эвенкийский район. Центр — село Саскылах.',
    sortOrder: 4,
  },
  {
    slug: 'nizhnekolymsky',
    name: 'Нижнеколымский улус',
    center: 'Черский',
    summary: 'Нижняя Колыма. Вес и объём считают заранее: отсек один на всю неделю.',
    sortOrder: 5,
  },
  {
    slug: 'abyysky',
    name: 'Абыйский улус',
    center: 'Белая Гора',
    summary: 'Центр улуса — Белая Гора на Индигирке. Рейс из Якутска один раз в неделю.',
    sortOrder: 6,
  },
];

export const products: ProductSeed[] = [
  {
    slug: 'sunny-gold',
    name: 'Масло подсолнечное Sunny Gold',
    summary: 'Продаётся ящиками. В ящике 12 бутылок, 12 кг и 0,04 м³.',
    imageUrl: '/products/sunny-gold.webp',
    saleOne: 'ящик',
    saleFew: 'ящика',
    saleMany: 'ящиков',
    piecesPerUnit: 12,
    pieceOne: 'бутылка',
    pieceFew: 'бутылки',
    pieceMany: 'бутылок',
    weightGrams: 12_000,
    volumeCm3: 40_000,
    priceKopecks: 180_000,
    sortOrder: 1,
  },
  {
    slug: 'eggs',
    name: 'Яйца куриные',
    summary: 'Продаются десятками. Один десяток — 10 яиц, 0,75 кг и 0,005 м³. Четыре десятка — это 40 яиц.',
    imageUrl: '/products/eggs.webp',
    saleOne: 'десяток',
    saleFew: 'десятка',
    saleMany: 'десятков',
    piecesPerUnit: 10,
    pieceOne: 'яйцо',
    pieceFew: 'яйца',
    pieceMany: 'яиц',
    weightGrams: 750,
    volumeCm3: 5_000,
    priceKopecks: 12_000,
    sortOrder: 2,
  },
  {
    slug: 'flour',
    name: 'Мука пшеничная',
    summary: 'Мешок 10 кг. Учебная цена и габарит для витрины, не прайс поставщика.',
    imageUrl: '/products/flour.webp',
    saleOne: 'мешок',
    saleFew: 'мешка',
    saleMany: 'мешков',
    piecesPerUnit: 1,
    pieceOne: null,
    pieceFew: null,
    pieceMany: null,
    weightGrams: 10_000,
    volumeCm3: 16_000,
    priceKopecks: 62_000,
    sortOrder: 3,
  },
  {
    slug: 'stew',
    name: 'Тушёнка говяжья',
    summary: 'Ящик из 12 банок. Учебная цена и габарит для витрины.',
    imageUrl: '/products/stew.webp',
    saleOne: 'ящик',
    saleFew: 'ящика',
    saleMany: 'ящиков',
    piecesPerUnit: 12,
    pieceOne: 'банка',
    pieceFew: 'банки',
    pieceMany: 'банок',
    weightGrams: 5_400,
    volumeCm3: 12_000,
    priceKopecks: 264_000,
    sortOrder: 4,
  },
];

export const DEMO_DIRECTION_SLUG = 'bulunsky';
export const DEMO_HOLD_NUMBER = 'SG-HOLD';
export const DEMO_HOLD_GRAMS = 3_900_000;
export const DEMO_HOLD_CM3 = 15_850_000;
export const DEMO_HOLD_NAME = 'Магазин «Полярная звезда»';
export const DEMO_HOLD_CONTACT = '+7 000 000-00-01';
