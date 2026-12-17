// Salon : liste des joueurs en temps réel et réglages de la partie (modifiables par l'hôte).
import { useEffect, useRef, useState } from 'react';
import {
  MAX_PLAYERS,
  MIN_PLAYERS,
  STYLE_IDS,
  STYLE_NAMES,
  type RoomSettings,
  type RoomState,
  type StyleId,
} from '@atelier/shared';
import { sounds } from '../audio';
import { Logo } from '../components/Logo';
import { EmoteKeys, PlayerAvatar } from '../game/LiveEmotes';
import { loadAtelierCharacter, playerColor } from '../game/util';
import { useGame } from '../net/game-connection';


function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return s ? `${m} min ${s} s` : `${m} min`;
}

export function Lobby({ room }: { room: RoomState }) {
  const game = useGame();
  const me = room.players.find((p) => p.id === game.myId);
  const isHost = !!me?.isHost;
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // On montre son personnage de l'atelier aux autres joueurs (vignette animée).
  useEffect(() => {
    game.sendAvatar(loadAtelierCharacter());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room.code, game.status]);

  // Petit carillon quand quelqu'un arrive.
  const count = room.players.length;
  const prevCount = useRef(count);
  useEffect(() => {
    if (count > prevCount.current) sounds.join();
    prevCount.current = count;
  }, [count]);

  const connectedCount = room.players.filter((p) => p.connected).length;
  const canStart = connectedCount >= MIN_PLAYERS;

  /** Envoie un changement de réglage au serveur (qui le vérifie et le diffuse à tous). */
  const change = async (changes: Partial<RoomSettings>) => {
    const res = await game.updateSettings(changes);
    setError(res.ok ? null : res.error);
  };

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(room.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* le presse-papiers n'est pas dispo en http hors localhost : tant pis */
    }
  };

  const s = room.settings;

  return (
    <main className="page lobby">
      <header className="lobby__header">
        <Logo small />
        <button className="btn btn--ghost" onClick={() => void game.leaveRoom()}>
          Quitter la salle
        </button>
      </header>

      <section className="card room-code">
        <span className="room-code__label">Code de la salle</span>
        <button className="room-code__value" onClick={copyCode} title="Copier le code">
          {room.code.split('').map((letter, i) => (
            <span key={i} style={{ animationDelay: `${i * 80}ms` }}>
              {letter}
            </span>
          ))}
        </button>
        <span className="room-code__hint">{copied ? 'Copié !' : 'Donne ce code à tes amis'}</span>
      </section>

      <div className="lobby__grid">
        {/* ---------- Joueurs ---------- */}
        <section className="card">
          <h2>
            Joueurs <small>{room.players.length} / {MAX_PLAYERS}</small>
          </h2>
          <ul className="players">
            {room.players.map((p) => (
              <li key={p.id} className={p.connected ? 'player' : 'player player--away'}>
                {p.avatar ? (
                  <PlayerAvatar playerId={p.id} character={p.avatar} className="player__live" />
                ) : (
                  <span className="player__avatar" style={{ background: playerColor(p.id) }}>
                    {p.nickname.charAt(0).toUpperCase()}
                  </span>
                )}
                <span className="player__name">
                  {p.nickname}
                  {p.id === game.myId && <em> (toi)</em>}
                </span>
                {p.isHost && (
                  <span className="badge" title="Hôte de la salle">
                    👑 Hôte
                  </span>
                )}
                {!p.connected && <span className="badge badge--muted">reconnexion…</span>}
              </li>
            ))}
          </ul>
          <EmoteKeys chosen={me?.avatar?.emotes} />
        </section>

        {/* ---------- Réglages ---------- */}
        <section className="card settings">
          <h2>Réglages {!isHost && <small>(choisis par l’hôte)</small>}</h2>
          <fieldset disabled={!isHost}>
            <Slider
              label="Manches"
              value={s.rounds}
              min={1}
              max={10}
              display={String(s.rounds)}
              onChange={(v) => change({ rounds: v })}
            />
            <Slider
              label="Phase Apparence"
              value={s.creationSeconds}
              min={60}
              max={300}
              step={30}
              display={formatDuration(s.creationSeconds)}
              onChange={(v) => change({ creationSeconds: v })}
            />

            <label className="toggle">
              <input
                type="checkbox"
                checked={s.powersEnabled}
                onChange={(e) => change({ powersEnabled: e.target.checked })}
              />
              <span>Phase Pouvoirs (capacités et emotes)</span>
            </label>
            {s.powersEnabled && (
              <Slider
                label="Phase Pouvoirs"
                value={s.powersSeconds}
                min={60}
                max={180}
                step={30}
                display={formatDuration(s.powersSeconds)}
                onChange={(v) => change({ powersSeconds: v })}
              />
            )}

            <div className="field">
              <span>Styles autorisés</span>
              <div className="chips">
                {STYLE_IDS.map((id) => {
                  const on = s.allowedStyles.includes(id);
                  return (
                    <button
                      key={id}
                      type="button"
                      className={on ? 'chip chip--on' : 'chip'}
                      onClick={() =>
                        change({
                          allowedStyles: on ? s.allowedStyles.filter((x) => x !== id) : [...s.allowedStyles, id],
                        })
                      }
                    >
                      {STYLE_NAMES[id]}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="field">
              <span>Choix du style</span>
              <div className="segmented">
                <button
                  type="button"
                  className={s.styleMode === 'libre' ? 'on' : ''}
                  onClick={() => change({ styleMode: 'libre' })}
                >
                  Libre
                </button>
                <button
                  type="button"
                  className={s.styleMode === 'impose' ? 'on' : ''}
                  onClick={() =>
                    change({
                      styleMode: 'impose',
                      // On impose un style autorisé, sinon le serveur refuserait.
                      imposedStyle: s.allowedStyles.includes(s.imposedStyle) ? s.imposedStyle : s.allowedStyles[0],
                    })
                  }
                >
                  Imposé
                </button>
              </div>
              {s.styleMode === 'impose' && (
                <select
                  value={s.imposedStyle}
                  onChange={(e) => change({ imposedStyle: e.target.value as StyleId })}
                >
                  {s.allowedStyles.map((id) => (
                    <option key={id} value={id}>
                      {STYLE_NAMES[id]}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </fieldset>
          {error && <p className="error">{error}</p>}
        </section>
      </div>

      <footer className="lobby__footer">
        {isHost ? (
          <>
            <button
              className="btn btn--primary btn--big"
              disabled={!canStart}
              onClick={async () => {
                const res = await game.startGame();
                setError(res.ok ? null : res.error);
              }}
            >
              Lancer la partie
            </button>
            {!canStart && <p className="hint">Il faut au moins {MIN_PLAYERS} joueurs connectés.</p>}
          </>
        ) : (
          <p className="hint">En attente du lancement par l’hôte…</p>
        )}
      </footer>
    </main>
  );
}

/** Un curseur avec son étiquette et sa valeur affichée. */
function Slider(props: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  display: string;
  onChange: (value: number) => void;
}) {
  return (
    <label className="field slider">
      <span>
        {props.label} <strong>{props.display}</strong>
      </span>
      <input
        type="range"
        min={props.min}
        max={props.max}
        step={props.step ?? 1}
        value={props.value}
        onChange={(e) => props.onChange(Number(e.target.value))}
      />
    </label>
  );
}
