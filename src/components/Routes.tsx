import { Fragment } from 'react';
import { ArrowRight, CalendarDays, Check, ChevronRight } from 'lucide-react';
import { formatKg, formatM3 } from '../lib/format';
import type { DirectionDTO } from '../lib/types';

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
