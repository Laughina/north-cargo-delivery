import { LockKeyhole } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { go } from '../lib/go';

export default function LoginForm() {
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setError('');
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ login, password }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(typeof data.error === 'string' ? data.error : 'Неверный логин или пароль.');
        return;
      }
      await go('/cabinet');
    } catch {
      setError('Нет связи с сервером.');
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="mx-auto max-w-md rounded-3xl border border-line bg-white p-6 shadow-sm md:p-8">
      <span className="grid h-11 w-11 place-items-center rounded-xl bg-ice text-tide">
        <LockKeyhole className="h-5 w-5" aria-hidden="true" />
      </span>
      <h1 className="mt-4 font-display text-3xl font-semibold tracking-tight">Кабинет диспетчера</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        Рейсы, заявки и телефоны заказчиков. Без входа эти данные не отдаются.
      </p>
      <form className="mt-6 grid gap-3" onSubmit={submit}>
        <label className="grid gap-1 text-sm">
          Логин
          <input className="h-11 rounded-xl border border-line bg-paper px-3" name="login" autoComplete="username" required data-testid="login" value={login} onChange={(event) => setLogin(event.target.value)} />
        </label>
        <label className="grid gap-1 text-sm">
          Пароль
          <input className="h-11 rounded-xl border border-line bg-paper px-3" type="password" name="password" autoComplete="current-password" required data-testid="password" value={password} onChange={(event) => setPassword(event.target.value)} />
        </label>
        {error && <p className="rounded-xl bg-danger/10 px-3 py-2 text-sm text-danger" role="alert">{error}</p>}
        <button className="mt-2 h-12 rounded-xl bg-tide font-medium text-white" type="submit" data-testid="login-submit" disabled={pending}>
          {pending ? 'Входим…' : 'Войти'}
        </button>
      </form>
      <p className="mt-4 rounded-xl bg-sand px-3 py-2 text-sm text-muted">
        Учебный вход: <span className="text-ink">dispatcher</span> / <span className="text-ink">sever2026</span>
      </p>
    </section>
  );
}
