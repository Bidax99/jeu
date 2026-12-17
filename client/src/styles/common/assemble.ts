// Assemble toutes les parties d'un personnage dans le bon ordre (de l'arrière vers l'avant),
// chaque morceau étant rangé dans le groupe de sa partie du squelette.
// Tous les packs de style utilisent cette fonction, avec leurs propres proportions,
// leur propre « peintre » et leurs petites différences de forme (Flavor).
import {
  addPoses,
  computeWorldMatrices,
  EXPRESSION_POSE,
  matrixToSvg,
  POSE_DATA,
  type CharacterData,
  type FocusArea,
  type RenderOptions,
  type RigPart,
} from '@atelier/shared';
import { SvgBuilder, type Painter } from './builder';
import { makeHeadMapper, type DrawContext, type Flavor } from './context';
import { computeLayout, type Layout, type Proportions } from './layout';
import { drawArmSkin, drawFoot, drawHand, drawLegSkin, drawNeck, drawTorsoSkin, type Side } from './parts/body';
import { drawBrow, drawEyes, drawHead, drawMouthVariants, drawNose, drawSideEars, drawTopEars } from './parts/face';
import {
  drawEarrings,
  drawGlasses,
  drawHeadwear,
  drawHeadwearBack,
  drawHorns,
  drawItem,
  drawNeckJewelry,
  drawTail,
  drawWing,
} from './parts/gear';
import { drawBeard, drawHairBack, drawHairFront, drawMustache } from './parts/hair';
import {
  drawArmorForearm,
  drawArmorShin,
  drawArmorShoulder,
  drawArmorTorso,
  drawBottomHips,
  drawBottomLeg,
  drawCapeBack,
  drawCapeFront,
  drawShoe,
  drawSleeve,
  drawTop,
} from './parts/outfit';
import { drawBackground, drawGroundShadow } from './parts/scene';

/** Objets tenus droits quelle que soit la position du bras. */
const UPRIGHT_ITEMS = new Set(['baton', 'arc', 'bouclier', 'livre', 'lanterne', 'potion']);

export interface StyleConfig {
  proportions: Proportions;
  flavor: Flavor;
  painter: (b: SvgBuilder) => Painter;
}

/** Cadrage (viewBox) selon la zone demandée. */
export function focusViewBox(L: Layout, focus: FocusArea = 'entier'): string {
  const { cx, cy, rx, ry } = L.head;
  switch (focus) {
    case 'visage': {
      const w = rx * 3.4;
      return `${cx - w / 2} ${cy - ry * 1.75} ${w} ${w * 1.05}`;
    }
    case 'buste': {
      const w = Math.max(L.shoulderHalf * 3.6, 200);
      return `${cx - w / 2} ${L.shoulderY - 60} ${w} ${w * 1.05}`;
    }
    case 'jambes': {
      const w = 200;
      return `${cx - w / 2} ${L.waistY - 10} ${w} ${L.ground - L.waistY + 30}`;
    }
    case 'pieds':
      return `${cx - 90} ${L.ground - 120} 180 150`;
    default:
      return '0 0 400 560';
  }
}

export function renderCharacter(c: CharacterData, cfg: StyleConfig, opts: RenderOptions): string {
  const b = new SvgBuilder(opts.idPrefix);
  const L = computeLayout(c, cfg.proportions);
  const ctx: DrawContext = { c, L, b, p: cfg.painter(b), f: cfg.flavor, U: makeHeadMapper(L) };

  // ---------- Décor ----------
  if (opts.background !== false) b.add(null, drawBackground(ctx, c.scene.background));
  b.add(null, drawGroundShadow(ctx));

  // ---------- Arrière-plan du personnage ----------
  b.add('cape', drawCapeBack(ctx));
  b.add('aile-d', drawWing(ctx, 'd'));
  b.add('aile-g', drawWing(ctx, 'g'));
  b.add('tete', drawHeadwearBack(ctx) + drawHairBack(ctx));
  b.add('queue', drawTail(ctx));

  // ---------- Jambes ----------
  for (const side of ['d', 'g'] as Side[]) {
    const barefoot = c.outfit.shoes.type === 'pieds-nus';
    b.add(`jambe-${side}-haut`, drawLegSkin(ctx, side, 'haut') + drawBottomLeg(ctx, side, 'haut') + drawShoe(ctx, side, 'haut'));
    b.add(
      `jambe-${side}-bas`,
      drawLegSkin(ctx, side, 'bas') + drawBottomLeg(ctx, side, 'bas') + drawArmorShin(ctx, side) + (barefoot ? drawFoot(ctx, side) : drawShoe(ctx, side, 'bas')),
    );
  }
  b.add('bassin', drawBottomHips(ctx));

  // ---------- Torse ----------
  b.add('cou', drawNeck(ctx));
  b.add('torse', drawTorsoSkin(ctx) + drawTop(ctx) + drawArmorTorso(ctx) + drawNeckJewelry(ctx) + drawCapeFront(ctx));

  // ---------- Tête ----------
  b.add('tete', drawSideEars(ctx) + drawHead(ctx) + drawEyes(ctx));
  b.add('sourcil-d', drawBrow(ctx, -1));
  b.add('sourcil-g', drawBrow(ctx, 1));
  b.add('tete', drawNose(ctx) + drawBeard(ctx));
  b.add('bouche', drawMouthVariants(ctx));
  b.add('tete', drawMustache(ctx) + drawEarrings(ctx) + drawTopEars(ctx) + drawHairFront(ctx) + drawHorns(ctx) + drawGlasses(ctx) + drawHeadwear(ctx));

  // ---------- Bras (devant le torse) ----------
  for (const side of ['g', 'd'] as Side[]) {
    b.add(`bras-${side}-haut`, drawArmSkin(ctx, side, 'haut') + drawSleeve(ctx, side, 'haut') + drawArmorShoulder(ctx, side));
    b.add(`bras-${side}-bas`, drawArmSkin(ctx, side, 'bas') + drawSleeve(ctx, side, 'bas') + drawArmorForearm(ctx, side));
    // Les lames suivent la main ; les objets « verticaux » (bâton, lanterne...) restent droits.
    const item = side === 'd' ? drawItem(ctx) : '';
    const upright = side === 'd' && UPRIGHT_ITEMS.has(c.accessories.item);
    const inFront = side === 'd' && ['bouclier', 'livre', 'potion'].includes(c.accessories.item);
    if (upright && !inFront) b.add('objet', item);
    b.add(`main-${side}`, (upright ? '' : item) + drawHand(ctx, side));
    if (upright && inFront) b.add('objet', item);
  }

  // ---------- Pose de départ ----------
  const pose = opts.pose ?? addPoses(POSE_DATA[c.scene.pose], EXPRESSION_POSE[c.face.mouth.expression]);
  const world = computeWorldMatrices(L.pivots, pose);
  const transforms: Partial<Record<RigPart, string>> = {};
  for (const [part, m] of Object.entries(world) as [RigPart, (typeof world)[RigPart]][]) transforms[part] = matrixToSvg(m);

  return b.toSvg(focusViewBox(L, opts.focus), L.pivots, transforms, `data-style="${c.style}" preserveAspectRatio="xMidYMid meet"`);
}
