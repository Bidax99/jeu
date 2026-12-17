// Les 6 décors de fond et l'ombre au sol.
import type { CharacterData } from '@atelier/shared';
import type { DrawContext } from '../context';
import { seededRandom, smoothPath } from '../geometry';
import { starPath } from './face';

const W = 400;
const H = 560;

export function drawBackground(ctx: DrawContext, bg: CharacterData['scene']['background']): string {
  const { b, p } = ctx;
  const ink = p.ink;
  const rect = (fill: string) => `<rect x="-400" y="-300" width="${W + 800}" height="${H + 600}" fill="${fill}"/>`;
  const rand = seededRandom(42);
  switch (bg) {
    case 'studio': {
      const g = b.radial([[0, '#fff4e0'], [0.6, '#f2c9a5'], [1, '#c98d7a']], 0.5, 0.4, 0.75);
      return rect(g) + `<ellipse cx="200" cy="560" rx="260" ry="70" fill="#a86b62" opacity="0.5"/>`;
    }
    case 'prairie': {
      const sky = b.linear([[0, '#7cc6ff'], [1, '#d9f1ff']]);
      let svg = rect(sky);
      svg += cloud(70, 90, 1, ink) + cloud(310, 60, 0.8, ink) + cloud(250, 150, 0.6, ink);
      svg += `<path d="${smoothPath([[-400, 420], [80, 380], [200, 400], [320, 370], [800, 395], [800, 580], [-400, 580]], true, 0.1)}" fill="#8fd16a" stroke="${ink}" stroke-width="3"/>`;
      svg += `<path d="${smoothPath([[-400, 470], [120, 440], [260, 465], [800, 445], [800, 580], [-400, 580]], true, 0.1)}" fill="#6dbb4f" stroke="${ink}" stroke-width="3"/>`;
      for (let i = 0; i < 14; i++) {
        const x = rand() * 400;
        const y = 480 + rand() * 70;
        svg += `<circle cx="${x}" cy="${y}" r="3" fill="${['#fff', '#ffd84a', '#ff8fb1'][i % 3]}" stroke="${ink}" stroke-width="1.2"/>`;
      }
      return svg;
    }
    case 'foret': {
      let svg = rect(b.linear([[0, '#1f4d3a'], [1, '#6fa66a']]));
      for (let layer = 0; layer < 2; layer++) {
        for (let i = 0; i < 6; i++) {
          const x = i * 80 - 20 + layer * 40 + rand() * 20;
          const h = 220 + rand() * 80;
          const base = 470 + layer * 30;
          const col = layer ? '#2f7a4a' : '#1d5a3a';
          svg += `<rect x="${x - 7}" y="${base - 60}" width="14" height="70" fill="#5a3a2a" stroke="${ink}" stroke-width="2.4"/>`;
          svg += `<path d="M${x} ${base - h}L${x + 50} ${base - 50}L${x - 50} ${base - 50}Z" fill="${col}" stroke="${ink}" stroke-width="2.6" stroke-linejoin="round"/>`;
        }
      }
      svg += `<rect x="-400" y="500" width="1200" height="80" fill="#4f8a3f" stroke="${ink}" stroke-width="3"/>`;
      for (let i = 0; i < 10; i++) svg += `<circle cx="${rand() * 400}" cy="${rand() * 380}" r="${1.5 + rand() * 2}" fill="#fff7a8" opacity="0.7"/>`;
      return svg;
    }
    case 'chateau': {
      let svg = rect(b.linear([[0, '#ffb38a'], [0.6, '#ffd9a0'], [1, '#ffe9c4']]));
      svg += `<circle cx="300" cy="150" r="46" fill="#fff1b8" opacity="0.9"/>`;
      const stone = '#9a8fb5';
      const tower = (x: number, w: number, h: number) =>
        `<rect x="${x - w / 2}" y="${480 - h}" width="${w}" height="${h}" fill="${stone}" stroke="${ink}" stroke-width="3"/>` +
        `<path d="M${x - w / 2 - 6} ${480 - h}L${x} ${480 - h - w * 0.9}L${x + w / 2 + 6} ${480 - h}Z" fill="#c2566a" stroke="${ink}" stroke-width="3" stroke-linejoin="round"/>` +
        `<rect x="${x - 5}" y="${480 - h + 30}" width="10" height="16" rx="5" fill="#4a3a5a"/>`;
      svg += `<rect x="60" y="330" width="280" height="150" fill="${stone}" stroke="${ink}" stroke-width="3"/>`;
      for (let x = 60; x < 340; x += 28) svg += `<rect x="${x}" y="314" width="16" height="18" fill="${stone}" stroke="${ink}" stroke-width="3"/>`;
      svg += tower(60, 64, 230) + tower(340, 64, 230) + tower(200, 70, 290);
      svg += `<rect x="-400" y="478" width="1200" height="100" fill="#7fb06a" stroke="${ink}" stroke-width="3"/>`;
      return svg;
    }
    case 'nuit': {
      let svg = rect(b.linear([[0, '#0d0b2a'], [0.7, '#2c2466'], [1, '#4b3a8a']]));
      for (let i = 0; i < 40; i++) {
        const x = rand() * 400;
        const y = rand() * 420;
        svg += rand() < 0.15 ? `<path d="${starPath(x, y, 5, 2, 4)}" fill="#fff7c8"/>` : `<circle cx="${x}" cy="${y}" r="${0.8 + rand() * 1.4}" fill="#fff" opacity="${0.5 + rand() * 0.5}"/>`;
      }
      svg += `<circle cx="90" cy="100" r="38" fill="#fff4c4" stroke="${ink}" stroke-width="3"/><circle cx="106" cy="90" r="34" fill="#1c1748"/>`;
      svg += `<path d="${smoothPath([[-400, 470], [100, 440], [220, 470], [800, 440], [800, 580], [-400, 580]], true, 0.1)}" fill="#1f2b4f" stroke="${ink}" stroke-width="3"/>`;
      return svg;
    }
    case 'neon': {
      let svg = rect(b.linear([[0, '#1a0b33'], [1, '#4a1556']]));
      const cols = ['#ff4fd8', '#4ff0ff', '#ffe14f'];
      for (let i = 0; i < 7; i++) {
        const w = 40 + rand() * 30;
        const x = i * 60 - 10;
        const h = 150 + rand() * 200;
        svg += `<rect x="${x}" y="${480 - h}" width="${w}" height="${h}" fill="#241445" stroke="${ink}" stroke-width="2.4"/>`;
        for (let j = 0; j < 6; j++) svg += `<rect x="${x + 8 + (j % 2) * 16}" y="${490 - h + j * 22}" width="8" height="10" fill="${cols[(i + j) % 3]}" opacity="${0.4 + rand() * 0.5}"/>`;
      }
      svg += `<rect x="-400" y="478" width="1200" height="100" fill="#120826"/>`;
      // grille au sol en perspective
      let grid = '';
      for (let i = -6; i <= 6; i++) grid += `M200 478L${200 + i * 70} 580`;
      for (const y of [490, 506, 528, 556]) grid += `M-400 ${y}H800`;
      svg += `<path d="${grid}" stroke="#ff4fd8" stroke-width="1.6" opacity="0.7"/>`;
      return svg;
    }
  }
}

function cloud(x: number, y: number, s: number, ink: string): string {
  const d = smoothPath(
    [[x - 50 * s, y + 10 * s], [x - 40 * s, y - 14 * s], [x - 12 * s, y - 26 * s], [x + 18 * s, y - 22 * s], [x + 40 * s, y - 8 * s], [x + 52 * s, y + 12 * s]],
    true,
    0,
  );
  return `<path d="${d}" fill="#fff" stroke="${ink}" stroke-width="2.6" opacity="0.95"/>`;
}

export function drawGroundShadow(ctx: DrawContext): string {
  const { L } = ctx;
  return `<ellipse cx="${L.cx}" cy="${L.ground + 4}" rx="${L.hipHalf * 2.4}" ry="12" fill="#1a0f26" opacity="0.28"/>`;
}
