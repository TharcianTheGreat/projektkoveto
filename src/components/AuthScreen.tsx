import { useState } from 'react';
import { backend } from '../data';

type Mode = 'login' | 'signup' | 'reset';

export function AuthScreen() {
  const [mode, setMode] = useState<Mode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const submit = async () => {
    setBusy(true);
    setMsg(null);
    try {
      if (mode === 'login') await backend.signIn(email, password);
      else if (mode === 'signup') {
        if (password.length < 8) throw new Error('A jelszó legalább 8 karakter legyen.');
        const confirm = await backend.signUp(email, password, name.trim() || email.split('@')[0]);
        if (confirm) setMsg({ ok: true, text: 'Elküldtünk egy megerősítő e-mailt. A benne lévő linkre kattintva tudsz belépni.' });
      } else {
        await backend.resetPassword(email);
        setMsg({ ok: true, text: 'Ha van ilyen fiók, elküldtük a jelszó-visszaállító linket. Belépés után a jobb oldali panelen adhatsz meg új jelszót.' });
      }
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-wrap">
      <form className="auth glass" onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <div className="logo big" aria-hidden="true"><span /></div>
        <h1>Projektkövető</h1>
        <p className="muted small">Területek, projektek, lépések — egy helyen.</p>

        {mode !== 'reset' && (
          <div className="tabs">
            <button type="button" className={mode === 'login' ? 'on' : ''} onClick={() => setMode('login')}>Belépés</button>
            <button type="button" className={mode === 'signup' ? 'on' : ''} onClick={() => setMode('signup')}>Regisztráció</button>
          </div>
        )}

        {mode === 'signup' && (
          <label className="field"><span>Név</span>
            <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
          </label>
        )}
        <label className="field"><span>E-mail cím</span>
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
        </label>
        {mode !== 'reset' && (
          <label className="field"><span>Jelszó</span>
            <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} />
          </label>
        )}

        {msg && <p className={`small ${msg.ok ? 'ok' : 'warn'}`}>{msg.text}</p>}

        <button className="btn btn-glow wide" disabled={busy}>
          {mode === 'login' ? 'Belépés' : mode === 'signup' ? 'Fiók létrehozása' : 'Visszaállító link küldése'}
        </button>
        <button type="button" className="link" onClick={() => { setMode(mode === 'reset' ? 'login' : 'reset'); setMsg(null); }}>
          {mode === 'reset' ? '← Vissza a belépéshez' : 'Elfelejtett jelszó'}
        </button>
      </form>
    </div>
  );
}
