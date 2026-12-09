import type { DeliveryQuote } from './pricing';
import { formatKg, formatM3, formatMoney } from './format';

export function tariffText(weightGrams: number, volumeCm3: number, delivery: DeliveryQuote): string {
  const byWeight = `${formatKg(weightGrams)} × 100 ₽ = ${formatMoney(delivery.byWeightKopecks)}`;
  const byVolume = `${formatM3(volumeCm3)} × 25 000 ₽ = ${formatMoney(delivery.byVolumeKopecks)}`;
  if (delivery.basis === 'equal') {
    return `По весу: ${byWeight}. По объёму: ${byVolume}. Суммы равны, к доставке берём эту величину.`;
  }
  if (delivery.basis === 'volume') {
    return `По весу: ${byWeight}. По объёму: ${byVolume}. Больше сумма по объёму — в заявку ставится она.`;
  }
  return `По весу: ${byWeight}. По объёму: ${byVolume}. Больше сумма по весу — в заявку ставится она.`;
}

type SkipView = {
  whenLabel: string;
  reason: 'weight' | 'volume' | 'both';
  freeGrams: number;
  freeCm3: number;
};

export function assignmentText(
  skipped: SkipView[],
  chosenWhen: string | null,
  weightGrams: number,
  volumeCm3: number,
): string {
  const need = `нужно ${formatKg(weightGrams)} и ${formatM3(volumeCm3)}`;
  if (skipped.length === 0 && chosenWhen) {
    return `Ближайший подходящий рейс — ${chosenWhen} по Якутску. На нём хватает и веса, и объёма (${need}).`;
  }

  const parts = skipped.map((skip) => {
    if (skip.reason === 'volume') {
      return `${skip.whenLabel}: по весу место есть (свободно ${formatKg(skip.freeGrams)}), по объёму нет (свободно ${formatM3(skip.freeCm3)}, нужно ${formatM3(volumeCm3)})`;
    }
    if (skip.reason === 'weight') {
      return `${skip.whenLabel}: по объёму место есть (свободно ${formatM3(skip.freeCm3)}), по весу нет (свободно ${formatKg(skip.freeGrams)}, нужно ${formatKg(weightGrams)})`;
    }
    return `${skip.whenLabel}: не хватает ни веса (свободно ${formatKg(skip.freeGrams)}), ни объёма (свободно ${formatM3(skip.freeCm3)})`;
  });

  if (chosenWhen) {
    return `${parts.join('. ')}. Весь груз пойдёт одним рейсом ${chosenWhen} по Якутску.`;
  }
  if (parts.length === 0) {
    return 'По этому направлению пока нет предстоящих рейсов. Диспетчер открывает неделю в кабинете.';
  }
  return `${parts.join('. ')}. Подходящего рейса нет: заявка уезжает только целиком, делить её по рейсам нельзя.`;
}

export function reconfirmText(shownWhen: string, nextWhen: string | null): string {
  if (!nextWhen) {
    return `Место на рейсе ${shownWhen} уже заняли. Другого рейса, куда войдёт весь груз, сейчас нет.`;
  }
  return `Место на рейсе ${shownWhen} уже заняли. Можно отправить ${nextWhen} по Якутску. Проверьте дату и подтвердите заявку ещё раз.`;
}

export function dateChangedText(nextWhen: string | null): string {
  if (!nextWhen) {
    return 'Показанный рейс уже не подходит, и другого рейса для всего груза нет.';
  }
  return `Дата изменилась. Ближайший рейс, куда входит весь груз, — ${nextWhen} по Якутску. Подтвердите её ещё раз.`;
}
