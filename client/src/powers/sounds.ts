// Sons des capacités, synthétisés (aucun fichier audio) : un « souffle » de bruit filtré
// pour le feu et l'eau, des notes cristallines pour la glace et la lumière, etc.
import type { Capacite } from '@atelier/shared';
import { tone } from '../audio';

let ctx: AudioContext | null = null;
function audio(): AudioContext | null {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

/** Bruit blanc filtré (souffle, explosion, vague...). */
function noise(duration: number, freq: number, q: number, volume: number, delay = 0, sweepTo?: number) {
  const a = audio();
  if (!a) return;
  const t = a.currentTime + delay;
  const buffer = a.createBuffer(1, Math.floor(a.sampleRate * duration), a.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const src = a.createBufferSource();
  src.buffer = buffer;
  const filter = a.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(freq, t);
  if (sweepTo) filter.frequency.exponentialRampToValueAtTime(sweepTo, t + duration);
  filter.Q.value = q;
  const gain = a.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(volume, t + 0.05);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  src.connect(filter).connect(gain).connect(a.destination);
  src.start(t);
}

export function capaciteSound(cap: Capacite) {
  const v = 0.12 + cap.intensite * 0.15;
  const d = 0.9; // la capacité « part » vers 0,9 s
  // Charge : petite montée
  tone(300, 0.5, 'sine', 0.06);
  tone(450, 0.4, 'sine', 0.05, 0.3);
  switch (cap.element) {
    case 'feu':
      noise(1.2, 600, 0.8, v, d, 200);
      break;
    case 'glace':
      [1568, 2093, 2637, 3136].forEach((f, i) => tone(f, 0.25, 'triangle', v * 0.5, d + i * 0.07));
      noise(0.4, 4000, 2, v * 0.5, d);
      break;
    case 'foudre':
      for (let i = 0; i < 4; i++) tone(80 + Math.random() * 60, 0.12, 'sawtooth', v * 0.8, d + i * 0.09);
      noise(0.5, 2500, 0.5, v, d);
      break;
    case 'eau':
      noise(1.0, 900, 1.2, v, d, 300);
      tone(500, 0.2, 'sine', v * 0.4, d + 0.2);
      break;
    case 'nature':
      noise(0.9, 1800, 1.5, v * 0.6, d, 3000);
      [659, 784, 988].forEach((f, i) => tone(f, 0.2, 'sine', v * 0.4, d + i * 0.1));
      break;
    case 'ombre':
      tone(70, 1.2, 'sawtooth', v * 0.6, d);
      noise(1.2, 250, 0.7, v * 0.8, d);
      break;
    case 'lumiere':
      [1047, 1319, 1568, 2093].forEach((f, i) => tone(f, 0.5, 'sine', v * 0.45, d + i * 0.06));
      break;
    case 'arcane':
      [523, 784, 659, 1047].forEach((f, i) => tone(f, 0.3, 'triangle', v * 0.45, d + i * 0.1));
      noise(0.6, 1500, 3, v * 0.4, d);
      break;
  }
  if (cap.forme === 'explosion') noise(0.9, 150, 0.6, v * 1.5, d, 60);
}
