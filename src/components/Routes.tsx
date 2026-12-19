import GeoMap, { type Pin } from './GeoMap';
import { Fragment, useMemo, useState } from 'react';
import { ArrowRight, CalendarDays, Check, ChevronRight } from 'lucide-react';
import { formatKg, formatM3 } from '../lib/format';
import type { DirectionDTO } from '../lib/types';

const yakutsk: [number,number] = [62.0272,129.7322];
const coordinates: Record<string,[number,number]> = {
  'Саскылах':[71.966,114.092], 'Тикси':[71.637,128.869], 'Депутатский':[69.302,139.962],
  'Чокурдах':[70.619,147.904], 'Черский':[68.75,161.33], 'Белая Гора':[68.536,146.186],
};
const available = (item: DirectionDTO) => item.flights.find(f => f.freeGrams>0 && f.freeCm3>0);

type Props = {
  directions: DirectionDTO[];
  directionId: number | null;
  onSelect: (id: number) => void;
};

export function Routes({ directions, directionId, onSelect }: Props) {
  const [opened,setOpened]=useState(false);
  const pins=useMemo<Pin[]>(()=>directions.filter(d=>coordinates[d.center]).map(d=>{
    const f=available(d);
    return {id:d.id,title:d.center,coords:coordinates[d.center],
      color:f?'#007a61':d.flights.length?'#c96614':'#60758b',
      detail:f?`${f.whenLabel} · свободно ${formatKg(f.freeGrams)} и ${formatM3(f.freeCm3)}`:
        d.flights.length?'Нет свободных мест':'Нет ближайших рейсов'};
  }),[directions]);
  const chosen=pins.find(pin=>pin.id===directionId);
  return (
    <section id="destination">
      <div className="route-heading">
        <h2>1. Куда везти</h2>
        <p>Ближайшие отправления по времени Якутска</p>
      </div>
      <details className="route-map" onToggle={event=>setOpened(event.currentTarget.open)}>
        <summary>Карта маршрутов · Якутия</summary>
        {opened && pins.length>0 && <GeoMap pins={pins} origin={yakutsk} selected={directionId} onSelect={onSelect} />}
        <div className="route-key"><span>Есть места</span><span>Мест нет</span><span>Нет рейсов</span></div>
        <p className="px-4 pb-4 text-sm text-muted" role="status">{chosen ? `Якутск → ${chosen.title} · ${chosen.detail}` :
          'Выберите пункт на карте или в списке. Пунктир показывает направление, а не фактическую дорогу.'}</p>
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
