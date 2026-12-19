import { getSqlite } from '../src/lib/sqlite';
import { yakutskMorning } from '../src/lib/format';
import { quoteDelivery } from '../src/lib/pricing';
import { FLIGHT_CAPACITY_CM3, FLIGHT_CAPACITY_GRAMS } from '../src/lib/constants';
import { DEMO_HOLD_CM3, DEMO_HOLD_GRAMS, DEMO_HOLD_NAME, DEMO_HOLD_CONTACT } from '../src/lib/reference-data';

// Изолированное направление для защиты. Никаких изменений существующих заявок и рейсов.
const db = getSqlite();
db.transaction(() => {
  if (db.prepare("SELECT id FROM Direction WHERE slug='demo-tiksi'").get()) {
    console.log('Учебное направление уже существует.');
    return;
  }
  const route = db.prepare(`INSERT INTO Direction(slug,name,center,summary,sortOrder)
    VALUES ('demo-tiksi','Булунский улус · Демо','Тикси','Учебные рейсы',100)`).run().lastInsertRowid;
  const now = new Date();
  const flight = db.prepare(`INSERT INTO Flight(directionId,departsAt,capacityGrams,capacityCm3,reservedGrams,reservedCm3,createdAt)
    VALUES(?,?,?,?,?,?,?)`);
  const first = flight.run(route,yakutskMorning(7,now).toISOString(),FLIGHT_CAPACITY_GRAMS,FLIGHT_CAPACITY_CM3,DEMO_HOLD_GRAMS,DEMO_HOLD_CM3,now.toISOString()).lastInsertRowid;
  flight.run(route,yakutskMorning(14,now).toISOString(),FLIGHT_CAPACITY_GRAMS,FLIGHT_CAPACITY_CM3,0,0,now.toISOString());
  const cost = quoteDelivery(DEMO_HOLD_GRAMS,DEMO_HOLD_CM3).kopecks;
  const hold = db.prepare(`INSERT INTO "Order"(publicNumber,directionId,flightId,customerName,customerContact,status,goodsKopecks,deliveryKopecks,totalKopecks,weightGrams,volumeCm3,isSeedHold,createdAt)
    VALUES('SG-DEMO-HOLD',?,?,?,?,'confirmed',0,?,?,?,?,1,?)`).run(route,first,DEMO_HOLD_NAME,DEMO_HOLD_CONTACT,cost,cost,DEMO_HOLD_GRAMS,DEMO_HOLD_CM3,now.toISOString());
  db.prepare(`INSERT INTO OrderLine(orderId,kind,name,quantity,unitWeightGrams,unitVolumeCm3,unitPriceKopecks,saleOne,saleFew,saleMany)
    VALUES(?,'custom','Учебная бронь',1,?,?,0,'партия','партии','партий')`).run(hold.lastInsertRowid,DEMO_HOLD_GRAMS,DEMO_HOLD_CM3);
}).immediate();
console.log('Демонстрационная витрина доступна по адресу /?demo=1');
