// Sons générés par le code avec Web Audio : aucun fichier son, tout est « synthétisé ».
let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null; // navigateur sans Web Audio : on reste silencieux
  }
}

/** Joue une note : fréquence (Hz), durée (s), forme d'onde, volume, et décalage de départ (s). */
export function tone(freq: number, duration = 0.15, type: OscillatorType = 'sine', volume = 0.2, delay = 0) {
  const a = audio();
  if (!a) return;
  const t = a.currentTime + delay;
  const osc = a.createOscillator();
  const gain = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  // Enveloppe : montée rapide puis descente douce, pour éviter les « clics ».
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(volume, t + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  osc.connect(gain).connect(a.destination);
  osc.start(t);
  osc.stop(t + duration + 0.05);
}

export const sounds = {
  /** Signal « plus que 30 secondes ». */
  warning: () => {
    tone(660, 0.18, 'triangle', 0.25);
    tone(880, 0.25, 'triangle', 0.25, 0.2);
  },
  /** Signal « plus que 10 secondes ». */
  urgent: () => {
    for (let i = 0; i < 3; i++) tone(988, 0.12, 'square', 0.12, i * 0.16);
  },
  /** Petit tic des dernières secondes. */
  tick: () => tone(1200, 0.05, 'square', 0.06),
  /** Fin du temps. */
  end: () => {
    tone(523, 0.2, 'sawtooth', 0.12);
    tone(392, 0.35, 'sawtooth', 0.12, 0.2);
  },
  /** Entrée d'un personnage au défilé. */
  whoosh: () => {
    const a = audio();
    if (!a) return;
    const t = a.currentTime;
    const osc = a.createOscillator();
    const gain = a.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, t);
    osc.frequency.exponentialRampToValueAtTime(880, t + 0.25);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.15, t + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    osc.connect(gain).connect(a.destination);
    osc.start(t);
    osc.stop(t + 0.4);
  },
  /** Clic doux (étoiles, boutons). */
  click: () => tone(1500, 0.04, 'triangle', 0.1),
  /** Fanfare de victoire. */
  fanfare: () => {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.25, 'triangle', 0.2, i * 0.13));
    tone(1047, 0.6, 'triangle', 0.2, 0.55);
  },
  /** Un joueur arrive dans le salon. */
  join: () => {
    tone(784, 0.12, 'triangle', 0.12);
    tone(1175, 0.18, 'triangle', 0.12, 0.1);
  },
  /** Début d'une nouvelle phase (gong doux). */
  phase: () => {
    tone(392, 0.5, 'sine', 0.16);
    tone(588, 0.5, 'sine', 0.1, 0.05);
    tone(784, 0.6, 'triangle', 0.08, 0.12);
  },
  /** Révélation des résultats. */
  reveal: () => [392, 523, 659].forEach((f, i) => tone(f, 0.18, 'sine', 0.18, i * 0.09)),
};
