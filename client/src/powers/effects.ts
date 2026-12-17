// Effets visuels des capacités, dessinés en Canvas 2D par-dessus le personnage.
//
// Une capacité = un ÉLÉMENT (feu, glace...) qui décide de l'aspect des particules,
// et une FORME (projectile, rayon...) qui décide de leur trajectoire.
// Le rendu s'adapte au style : contours épais et onomatopées en Cartoon,
// lignes de vitesse et flash en Animé, lueurs et flous en Semi-réaliste et Fantasy.
import type { Capacite, ElementId, StyleId } from '@atelier/shared';

/** Points du personnage utiles aux effets, en pixels du canvas (recalculés à chaque image). */
export interface Anchors {
  hand: [number, number];
  chest: [number, number];
  head: [number, number];
  feet: [number, number];
  /** Hauteur du personnage en pixels (pour l'échelle des effets). */
  height: number;
  /** Largeur et hauteur du canvas. */
  w: number;
  h: number;
}

export const EFFECT_DURATION = 3000;

type Kind = 'flamme' | 'eclat' | 'etincelle' | 'goutte' | 'feuille' | 'fumee' | 'rayon-lum' | 'rune' | 'point';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  rot: number;
  vr: number;
  color: string;
  kind: Kind;
  gravity: number;
}

const ONOMATOPEES: Record<ElementId, string> = {
  feu: 'FWOOSH !',
  glace: 'KRRSHH !',
  foudre: 'ZZAP !',
  eau: 'SPLASH !',
  nature: 'FWIIP !',
  ombre: 'WHOOM !',
  lumiere: 'SHIIING !',
  arcane: 'POUF !',
};

const PARTICLE_KIND: Record<ElementId, Kind> = {
  feu: 'flamme',
  glace: 'eclat',
  foudre: 'etincelle',
  eau: 'goutte',
  nature: 'feuille',
  ombre: 'fumee',
  lumiere: 'rayon-lum',
  arcane: 'rune',
};

/** Comportement des particules selon l'élément (vitesse, gravité, durée de vie). */
const MOTION: Record<ElementId, { speed: number; gravity: number; life: number; spin: number }> = {
  feu: { speed: 60, gravity: -140, life: 0.7, spin: 0 },
  glace: { speed: 90, gravity: 60, life: 0.9, spin: 4 },
  foudre: { speed: 260, gravity: 0, life: 0.25, spin: 0 },
  eau: { speed: 120, gravity: 260, life: 0.8, spin: 0 },
  nature: { speed: 70, gravity: 30, life: 1.4, spin: 3 },
  ombre: { speed: 35, gravity: -30, life: 1.3, spin: 0.5 },
  lumiere: { speed: 80, gravity: -20, life: 0.8, spin: 1 },
  arcane: { speed: 60, gravity: -50, life: 1.1, spin: 2 },
};

const INK = '#2b1b33';

function rand(a: number, b: number) {
  return a + Math.random() * (b - a);
}

function mixHex(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const c = [16, 8, 0].map((s) => Math.round(((pa >> s) & 255) * (1 - t) + ((pb >> s) & 255) * t));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

/** Une capacité en train d'être jouée. */
export class CapaciteEffect {
  private particles: Particle[] = [];
  private start = performance.now();
  private last = this.start;
  private frame = 0;
  private stopped = false;
  private ctx: CanvasRenderingContext2D;
  private emitted = 0;
  private flash = 0;
  private bolts: { pts: [number, number][]; life: number }[] = [];

  constructor(
    private canvas: HTMLCanvasElement,
    private cap: Capacite,
    private style: StyleId,
    private anchors: () => Anchors | null,
    private onEnd?: () => void,
  ) {
    this.ctx = canvas.getContext('2d')!;
    this.frame = requestAnimationFrame(this.tick);
  }

  stop() {
    if (this.stopped) return;
    this.stopped = true;
    cancelAnimationFrame(this.frame);
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  private get glow() {
    return this.style === 'semi-realiste' || this.style === 'fantasy' || this.style === 'realiste-3d';
  }

  /** Échelle de l'effet, selon la taille du perso et le curseur « taille ». */
  private scale(a: Anchors) {
    return (a.height / 420) * (0.6 + this.cap.taille * 0.9);
  }

  private emit(x: number, y: number, count: number, spread: number, dir?: [number, number], speedK = 1) {
    const el = this.cap.element;
    const m = MOTION[el];
    const n = Math.round(count * (0.5 + this.cap.intensite) * (this.style === 'fantasy' ? 1.3 : 1));
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = m.speed * rand(0.5, 1.2) * speedK;
      const vx = dir ? dir[0] * sp + rand(-1, 1) * spread : Math.cos(a) * sp;
      const vy = dir ? dir[1] * sp + rand(-1, 1) * spread : Math.sin(a) * sp;
      this.particles.push({
        x: x + rand(-spread, spread) * 0.3,
        y: y + rand(-spread, spread) * 0.3,
        vx,
        vy,
        life: 0,
        max: m.life * rand(0.6, 1.3),
        size: rand(4, 10),
        rot: Math.random() * Math.PI * 2,
        vr: rand(-m.spin, m.spin),
        color: Math.random() < 0.5 ? this.cap.couleur1 : this.cap.couleur2,
        kind: PARTICLE_KIND[el],
        gravity: m.gravity,
      });
    }
    this.emitted += n;
  }

  private tick = (now: number) => {
    if (this.stopped) return;
    const a = this.anchors();
    const t = (now - this.start) / EFFECT_DURATION;
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    if (!a || t >= 1) {
      this.stop();
      if (t >= 1) this.onEnd?.();
      return;
    }
    // Les points sont en pixels « CSS » : on adapte à la densité de l'écran.
    const dpr = this.canvas.width / Math.max(1, a.w);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const k = this.scale(a);
    ctx.save();
    if (this.glow) ctx.globalCompositeOperation = this.cap.element === 'ombre' ? 'source-over' : 'lighter';
    this.drawShape(a, t, k, dt);
    this.updateParticles(dt, k);
    ctx.restore();
    this.drawBolts(dt, k);
    this.drawStyleExtras(a, t, k);
    this.frame = requestAnimationFrame(this.tick);
  };

  // ---------------------------------------------------------------------------
  // Formes
  // ---------------------------------------------------------------------------

  private drawShape(a: Anchors, t: number, k: number, dt: number) {
    const ctx = this.ctx;
    const c1 = this.cap.couleur1;
    const c2 = this.cap.couleur2;
    const [hx, hy] = a.hand;
    const charge = t < 0.3;
    // Phase de charge commune : quelques particules autour de la main (ou du corps).
    if (charge && Math.random() < 0.6) {
      const at = this.cap.forme === 'aura' || this.cap.forme === 'bouclier' ? a.chest : this.cap.forme === 'cercle' ? a.feet : a.hand;
      this.emit(at[0], at[1], 1.2, 20 * k);
      this.orb(at[0], at[1], (6 + t * 40) * k * 0.6, c1, c2, 0.8);
    }
    const p = (t - 0.3) / 0.55; // progression de l'effet principal (0 à 1)
    if (p < 0 || p > 1.3) return;
    const fade = p > 1 ? 1 - (p - 1) / 0.3 : 1;
    ctx.globalAlpha = Math.max(0, fade);

    switch (this.cap.forme) {
      case 'projectile': {
        // Deux projectiles si l'intensité est forte
        const shots = this.cap.intensite > 0.66 ? 2 : 1;
        for (let s = 0; s < shots; s++) {
          const q = Math.min(1, Math.max(0, (p - s * 0.25) / 0.55));
          if (q <= 0 || q >= 1) {
            if (q >= 1 && !this.flags.has(`impact${s}`)) {
              this.flags.add(`impact${s}`);
              this.burst(a.w * 0.06, hy - s * 20 * k, k);
            }
            continue;
          }
          const x = hx + (a.w * 0.06 - hx) * q;
          const y = hy - s * 20 * k + Math.sin(q * Math.PI) * -18 * k;
          this.orb(x, y, 24 * k, c1, c2, 1);
          this.emit(x, y, 1.5, 8 * k, [1, rand(-0.2, 0.2)], 0.6);
          if (this.cap.element === 'foudre' && Math.random() < 0.3) this.bolt(x, y, x + 50 * k, y + rand(-30, 30) * k);
        }
        break;
      }
      case 'rayon': {
        const endX = a.w * 0.02;
        const width = (14 + this.cap.intensite * 18) * k * (0.85 + Math.sin(p * 40) * 0.15);
        const grad = ctx.createLinearGradient(0, hy - width, 0, hy + width);
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(0.3, c1);
        grad.addColorStop(0.5, '#ffffff');
        grad.addColorStop(0.7, c1);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        const grow = Math.min(1, p / 0.15);
        const x0 = hx;
        const x1 = hx + (endX - hx) * grow;
        if (this.glow) {
          ctx.shadowColor = c1;
          ctx.shadowBlur = 30;
        }
        ctx.fillStyle = grad;
        ctx.fillRect(x1, hy - width, x0 - x1, width * 2);
        if (this.style === 'cartoon') {
          ctx.strokeStyle = INK;
          ctx.lineWidth = 4;
          ctx.strokeRect(x1, hy - width * 0.6, x0 - x1, width * 1.2);
        }
        ctx.shadowBlur = 0;
        if (Math.random() < 0.8) this.emit(rand(x1, x0), hy, 1, width, [rand(-0.5, 0.5), rand(-1, 1)], 0.5);
        if (this.cap.element === 'foudre' && Math.random() < 0.4) this.bolt(x0, hy, x1, hy + rand(-20, 20) * k);
        this.orb(hx, hy, width * 1.3, c2, c1, 1);
        break;
      }
      case 'explosion': {
        const cx = a.w * 0.25;
        const cy = a.chest[1];
        if (!this.flags.has('boom')) {
          this.flags.add('boom');
          this.burst(cx, cy, k * 1.6);
          this.flash = 1;
        }
        const r = (30 + p * 160) * k;
        ctx.lineWidth = (18 * (1 - p) + 2) * k;
        ctx.strokeStyle = c1;
        if (this.glow) {
          ctx.shadowColor = c1;
          ctx.shadowBlur = 40;
        }
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.shadowBlur = 0;
        this.orb(cx, cy, r * 0.6 * (1 - p), c2, c1, 1 - p);
        if (this.style === 'cartoon') this.cartoonStar(cx, cy, r * 0.8 * (1 - p * 0.5), c2);
        break;
      }
      case 'aura': {
        const [cx, cy] = a.chest;
        const pulse = 1 + Math.sin(p * 18) * 0.06;
        const rx = a.height * 0.32 * pulse * (0.8 + this.cap.taille * 0.5);
        const ry = a.height * 0.58 * pulse * (0.8 + this.cap.taille * 0.5);
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, ry);
        g.addColorStop(0, 'rgba(0,0,0,0)');
        g.addColorStop(0.55, this.alpha(c1, 0.15));
        g.addColorStop(0.85, this.alpha(c1, 0.55 * this.cap.intensite + 0.2));
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        if (this.style === 'cartoon') {
          ctx.strokeStyle = INK;
          ctx.lineWidth = 4;
          ctx.setLineDash([18, 12]);
          ctx.lineDashOffset = -p * 200;
          ctx.stroke();
          ctx.setLineDash([]);
        }
        // Particules qui montent tout autour
        for (let i = 0; i < 2; i++) {
          const ang = Math.random() * Math.PI * 2;
          this.emit(cx + Math.cos(ang) * rx * 0.9, cy + Math.sin(ang) * ry * 0.9, 0.8, 4, [0, -1], 0.8);
        }
        break;
      }
      case 'bouclier': {
        const [cx, cy] = a.chest;
        const r = a.height * 0.42 * (0.75 + this.cap.taille * 0.5);
        const grow = Math.min(1, p / 0.15);
        const ripple = Math.sin(p * 25) * 0.04;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(grow * (1 + ripple), grow);
        const g = ctx.createRadialGradient(0, 0, r * 0.3, 0, 0, r);
        g.addColorStop(0, this.alpha(c2, 0.05));
        g.addColorStop(0.8, this.alpha(c1, 0.35));
        g.addColorStop(1, this.alpha(c2, 0.9));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        // Motif en hexagones
        ctx.strokeStyle = this.alpha(c2, 0.55);
        ctx.lineWidth = 1.5;
        const hs = r / 4;
        for (let ix = -4; ix <= 4; ix++) {
          for (let iy = -4; iy <= 4; iy++) {
            const x = ix * hs * 1.5;
            const y = iy * hs * 1.73 + (ix % 2 ? hs * 0.86 : 0);
            if (x * x + y * y > r * r * 0.85) continue;
            ctx.beginPath();
            for (let j = 0; j < 6; j++) {
              const an = (j / 6) * Math.PI * 2;
              ctx.lineTo(x + Math.cos(an) * hs * 0.95, y + Math.sin(an) * hs * 0.95);
            }
            ctx.closePath();
            ctx.stroke();
          }
        }
        ctx.lineWidth = this.style === 'cartoon' ? 5 : 3;
        ctx.strokeStyle = this.style === 'cartoon' ? INK : c2;
        if (this.glow) {
          ctx.shadowColor = c1;
          ctx.shadowBlur = 25;
        }
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        if (Math.random() < 0.5) {
          const ang = Math.random() * Math.PI * 2;
          this.emit(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r, 0.6, 3);
        }
        break;
      }
      case 'cercle': {
        const [fx, fy] = a.feet;
        const R = a.height * 0.38 * (0.75 + this.cap.taille * 0.5) * Math.min(1, p / 0.12);
        ctx.save();
        ctx.translate(fx, fy);
        ctx.scale(1, 0.32);
        ctx.rotate(p * 4);
        ctx.strokeStyle = c1;
        ctx.lineWidth = 4;
        if (this.glow) {
          ctx.shadowColor = c1;
          ctx.shadowBlur = 25;
        }
        for (const rr of [1, 0.8, 0.45]) {
          ctx.beginPath();
          ctx.arc(0, 0, R * rr, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        for (let i = 0; i <= 5; i++) {
          const an = ((i * 2) / 5) * Math.PI * 2;
          ctx[i ? 'lineTo' : 'moveTo'](Math.cos(an) * R * 0.8, Math.sin(an) * R * 0.8);
        }
        ctx.stroke();
        for (let i = 0; i < 10; i++) {
          const an = (i / 10) * Math.PI * 2;
          this.runeGlyph(Math.cos(an) * R * 0.9, Math.sin(an) * R * 0.9, 7 * k, an + Math.PI / 2, c2, i);
        }
        ctx.restore();
        // Colonne de lumière
        const colH = a.height * 1.1 * Math.min(1, Math.max(0, (p - 0.2) / 0.3));
        if (colH > 0) {
          // Colonne en forme de fuseau lumineux (dégradé radial étiré), plus intense en bas.
          ctx.save();
          ctx.translate(fx, fy);
          ctx.scale((R * 0.75) / colH, 1);
          const g = ctx.createRadialGradient(0, 0, 0, 0, 0, colH);
          g.addColorStop(0, this.alpha(c2, 0.7));
          g.addColorStop(0.4, this.alpha(c1, 0.4));
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(0, 0, colH, Math.PI, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          if (Math.random() < 0.8) this.emit(fx + rand(-R, R) * 0.7, fy, 1, 3, [0, -1], 1);
        }
        break;
      }
      case 'invocation': {
        // Un esprit élémentaire apparaît à côté du personnage.
        const appear = Math.min(1, p / 0.25);
        const sx = Math.min(a.w * 0.82, a.chest[0] + a.height * 0.42);
        const sy = a.chest[1] - a.height * 0.08 + Math.sin(p * 9) * 6 * k;
        this.spirit(sx, sy, 34 * k * appear * (0.8 + this.cap.taille * 0.6), c1, c2, p);
        if (Math.random() < 0.7) this.emit(sx, sy, 1, 20 * k);
        break;
      }
    }
    ctx.globalAlpha = 1;
    void dt;
  }

  private flags = new Set<string>();

  /** Explosion de particules dans toutes les directions. */
  private burst(x: number, y: number, k: number) {
    this.emit(x, y, 26, 10 * k, undefined, 1.6);
    this.flash = Math.max(this.flash, 0.6);
    if (this.cap.element === 'foudre') for (let i = 0; i < 4; i++) this.bolt(x, y, x + rand(-80, 80) * k, y + rand(-80, 80) * k);
  }

  private alpha(hex: string, a: number) {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${Math.max(0, Math.min(1, a))})`;
  }

  /** Boule d'énergie lumineuse. */
  private orb(x: number, y: number, r: number, c1: string, c2: string, alpha: number) {
    if (r <= 0) return;
    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha *= alpha;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * 1.8);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.25, c2);
    g.addColorStop(0.55, c1);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.8, 0, Math.PI * 2);
    ctx.fill();
    if (this.style === 'cartoon' && r > 6) {
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = c1;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(x, y, r * 0.75, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(x - r * 0.25, y - r * 0.25, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /** Étoile « BD » pour les explosions en Cartoon. */
  private cartoonStar(x: number, y: number, r: number, color: string) {
    const ctx = this.ctx;
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.beginPath();
    for (let i = 0; i < 20; i++) {
      const an = (i / 20) * Math.PI * 2;
      const rr = i % 2 ? r * 0.55 : r;
      ctx.lineTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr);
    }
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.restore();
  }

  private runeGlyph(x: number, y: number, s: number, rot: number, color: string, seed: number) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.lineTo(0, s);
    const v = seed % 4;
    if (v === 0) (ctx.moveTo(0, -s), ctx.lineTo(s * 0.7, -s * 0.3));
    if (v === 1) (ctx.moveTo(-s * 0.7, 0), ctx.lineTo(s * 0.7, -s * 0.6));
    if (v === 2) (ctx.moveTo(0, 0), ctx.lineTo(s * 0.7, s * 0.6), ctx.moveTo(0, 0), ctx.lineTo(-s * 0.7, s * 0.6));
    if (v === 3) (ctx.moveTo(-s * 0.6, -s * 0.6), ctx.lineTo(s * 0.6, -s * 0.6));
    ctx.stroke();
    ctx.restore();
  }

  /** Esprit invoqué : une silhouette lumineuse en forme de flamme/goutte, avec des yeux. */
  private spirit(x: number, y: number, r: number, c1: string, c2: string, p: number) {
    if (r <= 1) return;
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, y);
    const el = this.cap.element;
    if (this.glow) {
      ctx.shadowColor = c1;
      ctx.shadowBlur = 30;
    }
    const body = new Path2D();
    const wob = Math.sin(p * 30) * r * 0.08;
    body.moveTo(0, -r * 1.6 + wob);
    body.bezierCurveTo(r * 1.1, -r * 0.6, r * 1.1, r * 0.8, 0, r);
    body.bezierCurveTo(-r * 1.1, r * 0.8, -r * 1.1, -r * 0.6, 0, -r * 1.6 - wob);
    const g = ctx.createRadialGradient(0, r * 0.1, 0, 0, 0, r * 1.4);
    g.addColorStop(0, el === 'ombre' ? c2 : '#ffffff');
    g.addColorStop(0.45, c2);
    g.addColorStop(1, c1);
    ctx.fillStyle = g;
    ctx.fill(body);
    // Petites « oreilles » ou piques selon l'élément
    if (el === 'glace' || el === 'foudre' || el === 'arcane') {
      ctx.beginPath();
      ctx.moveTo(-r * 0.6, -r * 0.6);
      ctx.lineTo(-r * 0.95, -r * 1.35);
      ctx.lineTo(-r * 0.25, -r * 0.95);
      ctx.moveTo(r * 0.6, -r * 0.6);
      ctx.lineTo(r * 0.95, -r * 1.35);
      ctx.lineTo(r * 0.25, -r * 0.95);
      ctx.fill();
    }
    if (el === 'nature') {
      ctx.fillStyle = c1;
      ctx.beginPath();
      ctx.ellipse(r * 0.5, -r * 1.3, r * 0.35, r * 0.15, -0.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowBlur = 0;
    if (this.style === 'cartoon') {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.stroke(body);
    } else if (this.style === 'anime') {
      ctx.strokeStyle = this.alpha(c1, 0.9);
      ctx.lineWidth = 2;
      ctx.stroke(body);
    }
    // Yeux
    ctx.globalCompositeOperation = 'source-over';
    const blink = Math.sin(p * 13) > 0.95 ? 0.15 : 1;
    ctx.fillStyle = el === 'ombre' ? '#ffe14a' : '#2b1b33';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(s * r * 0.32, -r * 0.1, r * 0.13, r * 0.2 * blink, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /** Éclair en zigzag (foudre). */
  private bolt(x0: number, y0: number, x1: number, y1: number) {
    const pts: [number, number][] = [[x0, y0]];
    const n = 6;
    for (let i = 1; i < n; i++) {
      const q = i / n;
      pts.push([x0 + (x1 - x0) * q + rand(-12, 12), y0 + (y1 - y0) * q + rand(-12, 12)]);
    }
    pts.push([x1, y1]);
    this.bolts.push({ pts, life: 0.15 });
  }

  private drawBolts(dt: number, k: number) {
    const ctx = this.ctx;
    for (const b of this.bolts) {
      b.life -= dt;
      ctx.save();
      if (this.glow) {
        ctx.shadowColor = this.cap.couleur2;
        ctx.shadowBlur = 20;
      }
      for (const [w, col] of [
        [7 * k, this.style === 'cartoon' ? INK : this.cap.couleur2],
        [3 * k, this.cap.couleur1],
        [1.2 * k, '#ffffff'],
      ] as const) {
        ctx.strokeStyle = col;
        ctx.lineWidth = w;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        b.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.stroke();
      }
      ctx.restore();
    }
    this.bolts = this.bolts.filter((b) => b.life > 0);
  }

  // ---------------------------------------------------------------------------
  // Particules
  // ---------------------------------------------------------------------------

  private updateParticles(dt: number, k: number) {
    const ctx = this.ctx;
    for (const p of this.particles) {
      p.life += dt;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt * k;
      p.y += p.vy * dt * k;
      p.rot += p.vr * dt;
      const q = p.life / p.max;
      if (q >= 1) continue;
      const alpha = q < 0.15 ? q / 0.15 : 1 - (q - 0.15) / 0.85;
      ctx.globalAlpha = Math.max(0, alpha);
      this.drawParticle(p, q, k);
    }
    ctx.globalAlpha = 1;
    this.particles = this.particles.filter((p) => p.life < p.max);
  }

  private drawParticle(p: Particle, q: number, k: number) {
    const ctx = this.ctx;
    const s = p.size * k * (p.kind === 'fumee' ? 1 + q * 2.5 : p.kind === 'flamme' ? 1 - q * 0.6 : 1);
    const outline = this.style === 'cartoon';
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.fillStyle = p.kind === 'flamme' ? mixHex(this.cap.couleur2, this.cap.couleur1, q) : p.color;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    switch (p.kind) {
      case 'flamme':
        ctx.rotate(-p.rot);
        ctx.moveTo(0, -s * 1.6);
        ctx.quadraticCurveTo(s, 0, 0, s);
        ctx.quadraticCurveTo(-s, 0, 0, -s * 1.6);
        break;
      case 'eclat':
        ctx.moveTo(0, -s * 1.4);
        ctx.lineTo(s * 0.5, 0);
        ctx.lineTo(0, s * 1.4);
        ctx.lineTo(-s * 0.5, 0);
        ctx.closePath();
        break;
      case 'etincelle':
        ctx.rect(-s * 1.2, -s * 0.18, s * 2.4, s * 0.36);
        break;
      case 'goutte':
        ctx.rotate(-p.rot);
        ctx.moveTo(0, -s);
        ctx.quadraticCurveTo(s * 0.8, s * 0.2, 0, s * 0.8);
        ctx.quadraticCurveTo(-s * 0.8, s * 0.2, 0, -s);
        break;
      case 'feuille':
        ctx.ellipse(0, 0, s, s * 0.45, 0, 0, Math.PI * 2);
        break;
      case 'fumee':
        ctx.globalAlpha *= 0.45;
        ctx.arc(0, 0, s, 0, Math.PI * 2);
        break;
      case 'rayon-lum':
        for (let i = 0; i < 4; i++) {
          const an = (i / 4) * Math.PI * 2;
          ctx.lineTo(Math.cos(an) * s * 1.3, Math.sin(an) * s * 1.3);
          ctx.lineTo(Math.cos(an + Math.PI / 4) * s * 0.35, Math.sin(an + Math.PI / 4) * s * 0.35);
        }
        ctx.closePath();
        break;
      case 'rune':
        ctx.restore();
        this.runeGlyph(p.x, p.y, s, p.rot, p.color, Math.floor(p.size));
        return;
      default:
        ctx.arc(0, 0, s * 0.5, 0, Math.PI * 2);
    }
    ctx.fill();
    if (outline && p.kind !== 'fumee' && s > 3) ctx.stroke();
    ctx.restore();
  }

  // ---------------------------------------------------------------------------
  // Touches propres à chaque style
  // ---------------------------------------------------------------------------

  private drawStyleExtras(a: Anchors, t: number, k: number) {
    const ctx = this.ctx;
    // Flash blanc (impacts)
    if (this.flash > 0) {
      ctx.fillStyle = `rgba(255,255,255,${this.flash * (this.style === 'anime' ? 0.55 : 0.3)})`;
      ctx.fillRect(0, 0, a.w, a.h);
      this.flash = Math.max(0, this.flash - 0.08);
    }
    const climax = t > 0.33 && t < 0.62;
    if (this.style === 'anime' && climax) {
      // Lignes de vitesse qui convergent vers l'action
      const [cx, cy] = this.cap.forme === 'aura' || this.cap.forme === 'bouclier' ? a.chest : a.hand;
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      for (let i = 0; i < 26; i++) {
        const an = Math.random() * Math.PI * 2;
        const r0 = Math.max(a.w, a.h) * rand(0.35, 0.5);
        const r1 = Math.max(a.w, a.h) * 0.9;
        ctx.lineWidth = rand(1, 4);
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(an) * r0, cy + Math.sin(an) * r0);
        ctx.lineTo(cx + Math.cos(an) * r1, cy + Math.sin(an) * r1);
        ctx.stroke();
      }
      ctx.restore();
    }
    if (this.style === 'cartoon' && t > 0.35 && t < 0.8) {
      // Onomatopée qui grossit puis tremble
      const text = this.cap.forme === 'explosion' ? 'BOUM !' : this.cap.forme === 'bouclier' ? 'BLONG !' : ONOMATOPEES[this.cap.element];
      const q = (t - 0.35) / 0.45;
      const size = Math.min(1, q * 5) * 46 * k * (1 + this.cap.intensite * 0.3);
      ctx.save();
      ctx.translate(a.w * 0.5 + Math.sin(t * 90) * 2, a.h * 0.16);
      ctx.rotate(-0.12);
      ctx.font = `700 ${size}px Fredoka, system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineJoin = 'round';
      ctx.lineWidth = size * 0.22;
      ctx.strokeStyle = INK;
      ctx.strokeText(text, 0, 0);
      ctx.fillStyle = this.cap.couleur2;
      ctx.fillText(text, 0, 0);
      ctx.restore();
    }
    if (this.style === 'fantasy' && Math.random() < 0.4) {
      // Étincelles dorées supplémentaires
      this.emit(a.chest[0] + rand(-1, 1) * a.height * 0.3, a.chest[1] + rand(-1, 1) * a.height * 0.4, 0.3, 3);
    }
  }
}
