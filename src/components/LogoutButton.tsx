import { LogOut } from 'lucide-react';
import { useState } from 'react';
import { go } from '../lib/go';

export default function LogoutButton() {
  const [pending, setPending] = useState(false);

  async function logout() {
    setPending(true);
    await fetch('/api/auth/logout', {
      method: 'POST',
      headers: { accept: 'application/json' },
    });
    await go('/');
  }

  return (
    <button
      title="Выйти"
      type="button"
      onClick={logout}
      disabled={pending}
      className="inline-flex h-10 items-center gap-2 rounded-lg border border-line bg-card px-3 text-sm text-ink hover:bg-paper disabled:opacity-60"
    >
      <LogOut className="h-4 w-4" aria-hidden="true" />
      <span>{pending ? 'Выходим…' : 'Выйти'}</span>
    </button>
  );
}
