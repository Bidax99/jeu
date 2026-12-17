// Page d'accueil : mot de passe du serveur, pseudo, créer ou rejoindre une salle.
import { useState, type FormEvent } from 'react';
import { NICKNAME_MAX, ROOM_CODE_LENGTH } from '@atelier/shared';
import { Logo } from '../components/Logo';
import { useGame } from '../net/game-connection';

export function Home() {
  const game = useGame();
  const connected = game.status === 'connected';

  return (
    <main className="page page--center">
      <Logo />
      <p className="tagline">Crée un héros sur un thème imposé, puis vote pour le plus réussi.</p>
      <div className="card home-card">{connected ? <RoomForm /> : <PasswordForm />}</div>
      <a className="btn btn--ghost atelier-link" href="#atelier">
        🎨 S’entraîner dans l’atelier (solo)
      </a>
    </main>
  );
}

/** Étape 1 : le mot de passe du serveur. */
function PasswordForm() {
  const { connect, status, authError } = useGame();
  const [password, setPassword] = useState('');
  const busy = status === 'connecting';

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (password.trim()) connect(password.trim());
  };

  return (
    <form onSubmit={submit} className="stack">
      <label className="field">
        <span>Mot de passe du serveur</span>
        <input
          type="password"
          autoFocus
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Demande-le à l'organisateur"
        />
      </label>
      {authError && <p className="error">{authError}</p>}
      {status === 'offline' && <p className="error">Serveur injoignable. Est-il bien lancé ?</p>}
      <button className="btn btn--primary" disabled={busy || !password.trim()}>
        {busy ? 'Connexion…' : 'Entrer dans l’atelier'}
      </button>
    </form>
  );
}

/** Étape 2 : le pseudo, puis créer ou rejoindre une salle. */
function RoomForm() {
  const game = useGame();
  const [nickname, setNickname] = useState(game.savedNickname);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async (action: () => Promise<{ ok: boolean; error?: string }>) => {
    if (!nickname.trim()) return setError('Choisis d’abord un pseudo.');
    setBusy(true);
    setError(null);
    const res = await action();
    setBusy(false);
    if (!res.ok) setError(res.error ?? 'Erreur inconnue.');
  };

  return (
    <div className="stack">
      <label className="field">
        <span>Ton pseudo</span>
        <input
          autoFocus
          maxLength={NICKNAME_MAX}
          value={nickname}
          onChange={(e) => setNickname(e.target.value)}
          placeholder="Ex. : Capitaine Moustache"
        />
      </label>

      <button className="btn btn--primary" disabled={busy} onClick={() => run(() => game.createRoom(nickname.trim()))}>
        Créer une salle
      </button>

      <div className="divider">ou</div>

      <form
        className="join-row"
        onSubmit={(e) => {
          e.preventDefault();
          void run(() => game.joinRoom(nickname.trim(), code));
        }}
      >
        <input
          className="code-input"
          value={code}
          maxLength={ROOM_CODE_LENGTH}
          onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))}
          placeholder="CODE"
          aria-label="Code de la salle"
        />
        <button className="btn" disabled={busy || code.length !== ROOM_CODE_LENGTH}>
          Rejoindre
        </button>
      </form>

      {error && <p className="error">{error}</p>}

      <button className="link" onClick={game.forgetPassword}>
        Se déconnecter du serveur
      </button>
    </div>
  );
}
