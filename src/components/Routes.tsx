import { Fragment } from 'react';
import { ArrowRight, CalendarDays, Check, ChevronRight } from 'lucide-react';
import { formatKg, formatM3 } from '../lib/format';
import type { DirectionDTO } from '../lib/types';

function point(center:string) {
  const points:Record<string,number[]> = {'Саскылах':[16,25],'Тикси':[39,12],'Депутатский':[43,42],'Чокурдах':[65,24],'Черский':[85,40],'Белая Гора':[70,60]};
  return points[center] ?? points['Тикси'];
}

type Props = {
  directions: DirectionDTO[];
  directionId: number | null;
  onSelect: (id: number) => void;
};

export function Routes({ directions, directionId, onSelect }: Props) {
  return (
    <section id="destination">
      <div className="route-heading">
        <h2>1. Куда везти</h2>
        <p>Ближайшие отправления по времени Якутска</p>
      </div>
      <details className="route-map">
        <summary>Карта маршрутов · Якутия</summary>
        <div className="map-field">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <path d="M1 34L14 17 26 19 35 6 46 11 53 24 65 19 79 25 96 14 99 40 86 55 82 73 60 81 49 98 33 93 17 76 20 57 4 52Z" fill="#cfe2df"/>
            {directions.map(d => {
              const [x,y]=point(d.center);
              return <line key={d.id} x1="33" y1="87" x2={x} y2={y} stroke={directionId===d.id?'#ac5021':'#60949d'} strokeWidth={directionId===d.id?1:.4} strokeDasharray="1 1"/>;
            })}
          </svg>
          <strong>Якутск</strong>
          {directions.map(d=>{
            const [x,y]=point(d.center);
            return <button key={d.id} type="button" aria-pressed={directionId===d.id} onClick={()=>onSelect(d.id)} style={{left:x+'%',top:y+'%'}}>{d.center}</button>
          })}
        </div>
        <p className="p-3 text-sm text-muted" role="status">{directions.find(d=>d.id===directionId)?.flights.map(f=>f.whenLabel+' · '+formatKg(f.freeGrams)+' / '+formatM3(f.freeCm3)).join(' • ') || (directionId ? 'Будущих рейсов нет' : 'Схема без масштаба. Выберите пункт для просмотра рейсов.')}</p>
      </details>
      <div className="route-list">
        {directions.map((item) => {
          const selected = item.id === directionId;
          const first = item.flights.find((flight) => flight.freeGrams > 0 && flight.freeCm3 > 0);
          return (
            <Fragment key={item.id}>
              <button type="button" className="route" data-testid={`direction-${item.slug}`}
                aria-pressed={selected} onClick={() => onSelect(item.id)}>
                <span className="route-name">
                  <strong>{item.center}</strong>
                  {selected ? <Check size={19} aria-hidden="true" /> : <ChevronRight size={19} aria-hidden="true" />}
                </span>
                <span className="route-district">{item.name}</span>
                <span className="route-date">
                  <CalendarDays size={16} aria-hidden="true" />
                  {first ? first.whenLabel : item.flights.length ? 'Мест пока нет' : 'Рейсов пока нет'}
                </span>
              </button>
              {selected && (
                <div className="route-availability" data-testid="availability" role="region" aria-label="Рейсы">
                  <div>
                    <h3>Якутск → {item.center}</h3>
                    <p>{first ? 'Свободно на момент открытия страницы' : 'Попробуйте другое направление или проверьте расписание позже.'}</p>
                  </div>
                  {item.flights.length > 0 && (
                    <ul>
                      {item.flights.map((flight) => (
                        <li key={flight.id}>
                          {flight.whenLabel}
                          <strong>{formatKg(flight.freeGrams)} · {formatM3(flight.freeCm3)}</strong>
                        </li>
                      ))}
                    </ul>
                  )}
                  {first && <a href="#cargo">Выбрать груз <ArrowRight size={16} aria-hidden="true" /></a>}
                </div>
              )}
            </Fragment>
          );
        })}
      </div>
    </section>
  );
}
