import { confirmCargo } from '../src/lib/reserve';

const startAt = Number(process.env.RACE_START);
const input = JSON.parse(process.env.RACE_PAYLOAD ?? '{}');
while (Date.now() < startAt) {
  // Общий старт, чтобы две записи столкнулись, а не шли строго по очереди из-за разного времени запуска.
}

try {
  const result = confirmCargo(input);
  process.stdout.write(
    JSON.stringify({
      ok: true,
      result: result.result,
      number: result.result === 'confirmed' ? result.order.publicNumber : null,
    }),
  );
} catch (error) {
  process.stdout.write(JSON.stringify({ ok: false, message: error instanceof Error ? error.message : 'error' }));
}
