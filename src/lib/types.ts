export type ProductDTO = {
  id: number;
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
};

export type DirectionDTO = {
  id: number;
  slug: string;
  name: string;
  center: string;
  summary: string;
  flights: FlightBrief[];
};

export type FlightBrief = {
  id: number;
  directionId: number;
  directionName: string;
  center: string;
  departsAt: string;
  whenLabel: string;
  whenLong: string;
  freeGrams: number;
  freeCm3: number;
  capacityGrams: number;
  capacityCm3: number;
};

export type SkippedBrief = {
  flight: FlightBrief;
  reason: 'weight' | 'volume' | 'both';
  reasonText: string;
};

export type QuoteLineDTO = {
  name: string;
  quantityLabel: string;
  pieceLabel: string | null;
  goodsKopecks: number;
  weightGrams: number;
  volumeCm3: number;
};

export type QuoteDTO = {
  weightGrams: number;
  volumeCm3: number;
  goodsKopecks: number;
  deliveryByWeightKopecks: number;
  deliveryByVolumeKopecks: number;
  deliveryKopecks: number;
  totalKopecks: number;
  deliveryBasis: 'weight' | 'volume' | 'equal';
  tariffText: string;
  explanation: string;
  lines: QuoteLineDTO[];
  flight: FlightBrief | null;
  skipped: SkippedBrief[];
};

export type PublicOrderDTO = {
  publicNumber: string;
  status: 'confirmed' | 'cancelled' | 'transit' | 'delivered';
  statusLabel: string;
  directionName: string;
  center: string;
  departsAt: string | null;
  whenLabel: string | null;
  weightGrams: number;
  volumeCm3: number;
  goodsKopecks: number;
  deliveryKopecks: number;
  totalKopecks: number;
  tariffText: string;
  lines: QuoteLineDTO[];
  createdAt: string;
};

export type CabinetOrderDTO = PublicOrderDTO & {
  id: number;
  customerName: string;
  customerContact: string;
  isSeedHold: boolean;
  flightId: number | null;
};

export type ConfirmResult =
  | { result: 'confirmed'; order: PublicOrderDTO }
  | { result: 'reconfirm'; message: string; quote: QuoteDTO }
  | { result: 'unavailable'; message: string; quote: QuoteDTO };
