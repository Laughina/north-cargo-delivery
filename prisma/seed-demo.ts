import { quoteDelivery } from '../src/lib/pricing';
import { formatKg, formatM3, formatWhenLong, yakutskMorning } from '../src/lib/format';
import { createFlight } from '../src/lib/flights';
import { wipeOperationalData } from '../src/lib/maintenance';
import { prisma } from '../src/lib/prisma';
import {
  DEMO_DIRECTION_SLUG,
  DEMO_HOLD_CM3,
  DEMO_HOLD_CONTACT,
  DEMO_HOLD_GRAMS,
  DEMO_HOLD_NAME,
  DEMO_HOLD_NUMBER,
} from '../src/lib/reference-data';
import { freeCm3, freeGrams } from '../src/lib/assign';
import { readFlight } from '../src/lib/flight-rows';
import { getSqlite } from '../src/lib/sqlite';
import { DISPATCHER_LOGIN, DISPATCHER_PASSWORD, seedReference } from './seed-reference';

/**
 * Состояние для сценария защиты.
 * Два рейса одного направления через 7 суток.
 * На первом заранее занято 3 900 кг и 15,85 м³, второй пустой.
 */
await seedReference();
wipeOperationalData();

const direction = await prisma.direction.findUniqueOrThrow({ where: { slug: DEMO_DIRECTION_SLUG } });
const firstWhen = yakutskMorning(7);
const secondWhen = yakutskMorning(14);
const first = createFlight(direction.id, firstWhen);
const second = createFlight(direction.id, secondWhen);
if (!first.ok || !second.ok) {
  throw new Error(first.ok ? (second.ok ? '' : second.error) : first.error);
}

const delivery = quoteDelivery(DEMO_HOLD_GRAMS, DEMO_HOLD_CM3);
const db = getSqlite();
const txn = db.transaction(() => {
  db.prepare(
    `UPDATE Flight
     SET reservedGrams = @weight, reservedCm3 = @volume
     WHERE id = @id`,
  ).run({ id: first.id, weight: DEMO_HOLD_GRAMS, volume: DEMO_HOLD_CM3 });

  const order = db
    .prepare(
      `INSERT INTO "Order" (
         publicNumber, directionId, flightId, customerName, customerContact, status,
         goodsKopecks, deliveryKopecks, totalKopecks, weightGrams, volumeCm3,
         isSeedHold, createdAt
       ) VALUES (
         @publicNumber, @directionId, @flightId, @customerName, @customerContact, 'confirmed',
         0, @deliveryKopecks, @deliveryKopecks, @weightGrams, @volumeCm3,
         1, @createdAt
       )`,
    )
    .run({
      publicNumber: DEMO_HOLD_NUMBER,
      directionId: direction.id,
      flightId: first.id,
      customerName: DEMO_HOLD_NAME,
      customerContact: DEMO_HOLD_CONTACT,
      deliveryKopecks: delivery.kopecks,
      weightGrams: DEMO_HOLD_GRAMS,
      volumeCm3: DEMO_HOLD_CM3,
      createdAt: new Date().toISOString(),
    });

  db.prepare(
    `INSERT INTO OrderLine (
       orderId, kind, name, quantity,
       unitWeightGrams, unitVolumeCm3, unitPriceKopecks,
       saleOne, saleFew, saleMany
     ) VALUES (
       @orderId, 'custom', @name, 1,
       @unitWeightGrams, @unitVolumeCm3, 0,
       'партия', 'партии', 'партий'
     )`,
  ).run({
    orderId: Number(order.lastInsertRowid),
    name: 'Сборный груз, уже принятый на рейс',
    unitWeightGrams: DEMO_HOLD_GRAMS,
    unitVolumeCm3: DEMO_HOLD_CM3,
  });
});
txn.immediate();

const loadedFirst = readFlight(db, first.id);
const loadedSecond = readFlight(db, second.id);
if (!loadedFirst || !loadedSecond) throw new Error('Учебные рейсы не записались.');

console.log('Сценарий защиты готов.');
console.log(`Направление: ${direction.name}, центр — ${direction.center}.`);
console.log(
  `Ближний рейс ${formatWhenLong(loadedFirst.departsAt)}: занято ${formatKg(loadedFirst.reservedGrams)} и ${formatM3(loadedFirst.reservedCm3)}, свободно ${formatKg(freeGrams(loadedFirst))} и ${formatM3(freeCm3(loadedFirst))}.`,
);
console.log(
  `Следующий рейс ${formatWhenLong(loadedSecond.departsAt)}: свободно ${formatKg(freeGrams(loadedSecond))} и ${formatM3(freeCm3(loadedSecond))}.`,
);
console.log(`Учебная заявка на ближнем рейсе: ${DEMO_HOLD_NUMBER}. Её не отменяйте, пока идёте по сценарию.`);
console.log(`Диспетчер: ${DISPATCHER_LOGIN} / ${DISPATCHER_PASSWORD}`);
await prisma.$disconnect();
