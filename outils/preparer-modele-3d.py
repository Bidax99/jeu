#!/usr/bin/env python3
"""Prépare le modèle humain 3D du style « Réaliste 3D » à partir des données MPFB (CC0).

On n'a besoin de lancer ce script qu'une seule fois (le résultat est déjà dans le dépôt,
dans client/public/modeles/humain/). Il sert si l'on veut ajouter des morphologies.

Usage :
    git clone --depth 1 https://github.com/makehumancommunity/mpfb2
    python3 outils/preparer-modele-3d.py mpfb2/src/mpfb/data

Ce qu'il produit :
    humain.json  la description (groupes, os, liste des cibles de morphing)
    humain.bin   les données brutes (positions, UV, triangles, poids des os, cibles)
    peau-*.jpg   les masques de peau (lèvres, ongles…) réduits

Les données MakeHuman/MPFB (maillage hm08, cibles, squelette « game_engine ») sont
publiées sous licence CC0 (domaine public).
"""
import gzip
import json
import struct
import sys
from pathlib import Path

import numpy as np
from PIL import Image

SRC = Path(sys.argv[1] if len(sys.argv) > 1 else 'mpfb2/src/mpfb/data')
OUT = Path(__file__).resolve().parent.parent / 'client' / 'public' / 'modeles' / 'humain'
OUT.mkdir(parents=True, exist_ok=True)

# Le maillage est en décimètres : on passe en mètres.
SCALE = 0.1

# ---------------------------------------------------------------------------
# 1. Lecture du maillage de base
# ---------------------------------------------------------------------------
positions, uvs, faces = [], [], []  # faces : (groupe, [(v, vt), ...])
group = None
for line in open(SRC / '3dobjs' / 'base.obj'):
    if line.startswith('v '):
        positions.append([float(x) for x in line.split()[1:4]])
    elif line.startswith('vt '):
        uvs.append([float(x) for x in line.split()[1:3]])
    elif line.startswith('g '):
        group = line.split()[1]
    elif line.startswith('f '):
        corners = []
        for c in line.split()[1:]:
            v, vt = c.split('/')[:2]
            corners.append((int(v) - 1, int(vt) - 1))
        faces.append((group, corners))
positions = np.array(positions, dtype=np.float64) * SCALE
uvs = np.array(uvs, dtype=np.float32)
N = len(positions)
print('sommets :', N)

vgroups = json.load(open(SRC / 'mesh_metadata' / 'basemesh_vertex_groups.json'))


def group_vertices(name):
    out = []
    for a, b in vgroups[name]:
        out.extend(range(a, b + 1))
    return out


# Les morceaux que l'on garde pour l'affichage (les cubes « joint-* » servent seulement
# à placer les os).
PIECES = {
    'corps': ['body'],
    'cils': [
        'helper-l-eyelashes-1', 'helper-l-eyelashes-2', 'helper-r-eyelashes-1', 'helper-r-eyelashes-2'
    ],
    'dents': ['helper-upper-teeth', 'helper-lower-teeth'],
    'langue': ['helper-tongue'],
    'calotte': ['helper-hair'],
    'collant': ['helper-tights'],
    'jupe': ['helper-skirt'],
}

# Un sommet de rendu = un couple (sommet, coordonnée UV). On garde l'indice d'origine
# pour pouvoir appliquer les morphologies (calculées sur les sommets d'origine).
render_index = {}
render_orig, render_uv = [], []
piece_tris = {}
piece_quads_orig = {}
for piece, groups in PIECES.items():
    tris, quads = [], []
    for g, corners in faces:
        if g not in groups:
            continue
        ids = []
        for v, vt in corners:
            key = (v, vt)
            if key not in render_index:
                render_index[key] = len(render_orig)
                render_orig.append(v)
                render_uv.append(uvs[vt])
            ids.append(render_index[key])
        quads.append([v for v, _ in corners])
        for i in range(1, len(ids) - 1):
            tris.append([ids[0], ids[i], ids[i + 1]])
    piece_tris[piece] = np.array(tris, dtype=np.uint32)
    piece_quads_orig[piece] = quads
render_orig = np.array(render_orig, dtype=np.uint32)
render_uv = np.array(render_uv, dtype=np.float32)
R = len(render_orig)
print('sommets de rendu :', R)

# Triangles en indices d'origine (pour calculer des normales lisses malgré les coutures UV).
orig_tris = []
for piece, quads in piece_quads_orig.items():
    for q in quads:
        for i in range(1, len(q) - 1):
            orig_tris.append([q[0], q[i], q[i + 1]])
orig_tris = np.array(orig_tris, dtype=np.uint32)

# ---------------------------------------------------------------------------
# 2. Cibles de morphing
# ---------------------------------------------------------------------------


def load_target(rel):
    """Renvoie un tableau dense (N, 3) des déplacements de la cible, en mètres."""
    d = np.zeros((N, 3))
    data = gzip.open(SRC / 'targets' / (rel + '.target.gz')).read().decode()
    for line in data.splitlines():
        p = line.split()
        if len(p) == 4 and not line.startswith('#'):
            d[int(p[0])] = [float(p[1]), float(p[2]), float(p[3])]
    return d * SCALE


MACRO = SRC / 'targets' / 'macrodetails'
GENDERS = ['female', 'male']
MUSCLES = ['minmuscle', 'averagemuscle', 'maxmuscle']
WEIGHTS = ['minweight', 'averageweight', 'maxweight']
RACES = ['african', 'asian', 'caucasian']

# Coins de la morphologie (sexe × musculature × poids) : on y « plie » aussi le mélange
# des 3 origines et des proportions idéales, qui ne sont pas réglables dans le jeu.
macro_corners = []
for g in GENDERS:
    race = sum(load_target(f'macrodetails/{r}-{g}-young') for r in RACES) / 3
    for m in MUSCLES:
        for w in WEIGHTS:
            d = load_target(f'macrodetails/universal-{g}-young-{m}-{w}') + race
            prop = f'macrodetails/proportions/{g}-young-{m}-{w}-idealproportions'
            if (SRC / 'targets' / (prop + '.target.gz')).exists():
                d += 0.5 * load_target(prop)
            macro_corners.append((f'{g}-{m}-{w}', d))
            hmax = f'macrodetails/height/{g}-young-{m}-{w}-maxheight'
            hmin = f'macrodetails/height/{g}-young-{m}-{w}-minheight'
            macro_corners.append((f'{g}-{m}-{w}-grand', load_target(hmax)))
            macro_corners.append((f'{g}-{m}-{w}-petit', load_target(hmin)))

# Cibles du visage (réglages de l'éditeur). Les cibles l-/r- sont fusionnées.
FACE_TARGETS = {
    'tete-ovale': ['head/head-oval'],
    'tete-ronde': ['head/head-round'],
    'tete-carree': ['head/head-square'],
    'tete-coeur': ['head/head-invertedtriangular'],
    'tete-longue': ['head/head-scale-vert-incr'],
    'tete-etroite': ['head/head-scale-horiz-decr'],
    'machoire-large': ['chin/chin-width-incr', 'chin/chin-bones-incr'],
    'machoire-fine': ['chin/chin-width-decr', 'chin/chin-bones-decr'],
    'menton-fort': ['chin/chin-prominent-incr'],
    'menton-pointu': ['chin/chin-triangle'],
    'pommettes': ['cheek/l-cheek-bones-incr', 'cheek/r-cheek-bones-incr'],
    'joues-creuses': ['cheek/l-cheek-volume-decr', 'cheek/r-cheek-volume-decr'],
    'joues-rondes': ['cheek/l-cheek-volume-incr', 'cheek/r-cheek-volume-incr'],
    'yeux-grands': ['eyes/l-eye-scale-incr', 'eyes/r-eye-scale-incr'],
    'yeux-petits': ['eyes/l-eye-scale-decr', 'eyes/r-eye-scale-decr'],
    'yeux-ecartes': ['eyes/l-eye-trans-out', 'eyes/r-eye-trans-out'],
    'yeux-rapproches': ['eyes/l-eye-trans-in', 'eyes/r-eye-trans-in'],
    'yeux-ronds': ['eyes/l-eye-height2-incr', 'eyes/r-eye-height2-incr'],
    'yeux-plisses': ['eyes/l-eye-height2-decr', 'eyes/r-eye-height2-decr'],
    'yeux-tombants': ['eyes/l-eye-corner1-down', 'eyes/r-eye-corner1-down'],
    'yeux-releves': ['eyes/l-eye-corner1-up', 'eyes/r-eye-corner1-up'],
    'yeux-paupiere': ['eyes/l-eye-eyefold-down', 'eyes/r-eye-eyefold-down'],
    'nez-grand': ['nose/nose-scale-vert-incr', 'nose/nose-scale-depth-incr'],
    'nez-petit': ['nose/nose-scale-vert-decr', 'nose/nose-scale-depth-decr'],
    'nez-large': ['nose/nose-scale-horiz-incr', 'nose/nose-flaring-incr', 'nose/nose-nostrils-width-incr'],
    'nez-fin': ['nose/nose-scale-horiz-decr', 'nose/nose-point-width-decr'],
    'nez-bosse': ['nose/nose-hump-incr', 'nose/nose-curve-convex'],
    'nez-retrousse': ['nose/nose-point-up', 'nose/nose-curve-concave'],
    'nez-bouton': ['nose/nose-volume-decr', 'nose/nose-point-up'],
    'nez-pointu': ['nose/nose-point-width-decr', 'nose/nose-septumangle-decr'],
    'bouche-large': ['mouth/mouth-scale-horiz-incr'],
    'bouche-petite': ['mouth/mouth-scale-horiz-decr'],
    'levres-pleines': ['mouth/mouth-upperlip-volume-incr', 'mouth/mouth-lowerlip-volume-incr'],
    'levres-fines': ['mouth/mouth-upperlip-volume-decr', 'mouth/mouth-lowerlip-volume-decr'],
    'arc-cupidon': ['mouth/mouth-cupidsbow-incr'],
    'oreilles-pointues': [
        'ears/l-ear-shape-pointed', 'ears/r-ear-shape-pointed',
        'ears/l-ear-scale-vert-incr', 'ears/r-ear-scale-vert-incr',
    ],
    'oreilles-grandes': ['ears/l-ear-scale-incr', 'ears/r-ear-scale-incr'],
}
face_targets = [(name, sum(load_target(t) for t in parts)) for name, parts in FACE_TARGETS.items()]

# Expressions (unités d'expression faciale) : animées par la carte graphique.
EXPR = 'expression/units/caucasian/'
EXPR_UNITS = [
    'eye-left-closure', 'eye-right-closure', 'eye-left-opened-up', 'eye-right-opened-up',
    'eye-left-slit', 'eye-right-slit',
    'eyebrows-left-down', 'eyebrows-right-down', 'eyebrows-left-up', 'eyebrows-right-up',
    'eyebrows-left-inner-up', 'eyebrows-right-inner-up',
    'mouth-open', 'mouth-corner-puller', 'mouth-depression', 'mouth-elevation', 'mouth-compression',
    'mouth-retraction', 'mouth-upward-retraction', 'mouth-pursing', 'mouth-parling',
    'mouth-depression-retraction', 'nose-compression', 'nose-left-elevation', 'nose-right-elevation',
    'neck-platysma',
]
expr_targets = [(u, load_target(EXPR + u)) for u in EXPR_UNITS]

# ---------------------------------------------------------------------------
# 3. Squelette (rig « game_engine » de MPFB, compatible avec les moteurs de jeu)
# ---------------------------------------------------------------------------
rig = json.load(open(SRC / 'rigs' / 'standard' / 'rig.game_engine.json'))
weights = json.load(open(SRC / 'rigs' / 'standard' / 'weights.game_engine.json'))['weights']


def joint_spec(spec):
    """Liste de sommets dont la moyenne donne la position de l'articulation."""
    if spec['strategy'] == 'CUBE':
        return group_vertices(spec['cube_name'])
    if spec['strategy'] in ('MEAN', 'VERTEX'):
        return spec.get('vertex_indices') or [spec['vertex_index']]
    raise ValueError(spec)


bone_names = list(rig.keys())
# Ordre : les parents avant les enfants.
ordered = []
while len(ordered) < len(bone_names):
    for b in bone_names:
        if b in ordered:
            continue
        p = rig[b]['parent']
        if not p or p in ordered:
            ordered.append(b)
bones = []
for b in ordered:
    bones.append({
        'name': b,
        'parent': ordered.index(rig[b]['parent']) if rig[b]['parent'] else -1,
        'head': joint_spec(rig[b]['head']),
        'tail': joint_spec(rig[b]['tail']),
    })

# 4 influences maximum par sommet d'origine.
infl = [[] for _ in range(N)]
for b, lst in weights.items():
    bi = ordered.index(b)
    for v, w in lst:
        infl[v].append((w, bi))
skin_idx = np.zeros((N, 4), dtype=np.uint8)
skin_w = np.zeros((N, 4), dtype=np.float32)
for v in range(N):
    best = sorted(infl[v], reverse=True)[:4]
    tot = sum(w for w, _ in best) or 1
    for k, (w, bi) in enumerate(best):
        skin_idx[v, k] = bi
        skin_w[v, k] = w / tot

# Les cils et la langue suivent la tête (leurs poids d'origine sont parfois vides).
head_i = ordered.index('head')
for piece in ('cils', 'dents', 'langue'):
    for g in PIECES[piece]:
        for v in group_vertices(g):
            if skin_w[v].sum() == 0:
                skin_idx[v] = [head_i, 0, 0, 0]
                skin_w[v] = [1, 0, 0, 0]

# ---------------------------------------------------------------------------
# 4. Écriture du fichier binaire
# ---------------------------------------------------------------------------
blob = bytearray()
buffers = {}


def add(name, arr, dtype):
    a = np.ascontiguousarray(arr, dtype=dtype)
    while len(blob) % 4:
        blob.append(0)
    buffers[name] = {'offset': len(blob), 'length': int(a.size), 'type': np.dtype(dtype).name}
    blob.extend(a.tobytes())


def add_sparse(prefix, name, d, eps=1e-6):
    idx = np.nonzero(np.abs(d).max(axis=1) > eps)[0]
    add(f'{prefix}:{name}:idx', idx, np.uint32)
    # Déplacements en int16 (deux fois plus léger que des float), avec un pas propre à
    # chaque cible pour garder la meilleure précision.
    step = max(float(np.abs(d[idx]).max()) / 32000, 1e-6) if len(idx) else 1e-6
    add(f'{prefix}:{name}:d', np.round(d[idx] / step), np.int16)
    buffers[f'{prefix}:{name}:d']['step'] = step


add('position', positions, np.float32)
add('tris', orig_tris, np.uint32)
add('renderOrig', render_orig, np.uint32)
add('uv', render_uv, np.float32)
for piece, tris in piece_tris.items():
    add(f'piece:{piece}', tris, np.uint32)
add('skinIndex', skin_idx, np.uint8)
add('skinWeight', skin_w, np.float32)
for name, d in macro_corners:
    add_sparse('macro', name, d)
for name, d in face_targets:
    add_sparse('face', name, d)
for name, d in expr_targets:
    add_sparse('expr', name, d)

manifest = {
    'source': 'MakeHuman / MPFB2 (CC0) — maillage hm08, rig game_engine',
    'vertexCount': N,
    'renderVertexCount': R,
    'pieces': list(PIECES.keys()),
    'bones': bones,
    'macro': [n for n, _ in macro_corners],
    'face': [n for n, _ in face_targets],
    'expr': [n for n, _ in expr_targets],
    'groups': {
        g: group_vertices(g)
        for g in ['helper-l-eye', 'helper-r-eye', 'joint-l-eye', 'joint-r-eye', 'joint-ground']
    },
    'buffers': buffers,
}
(OUT / 'humain.json').write_text(json.dumps(manifest, separators=(',', ':')))
(OUT / 'humain.bin').write_bytes(bytes(blob))
print('humain.bin :', round(len(blob) / 1e6, 2), 'Mo')

# Masques de peau, réduits à 1024 px et rassemblés dans une seule image RVB :
# R = lèvres, V = ongles (mains + pieds), B = paupières.
TEX = SRC / 'textures'


def mask(name):
    return Image.open(TEX / name).convert('L').resize((1024, 1024), Image.LANCZOS)


lips = mask('mpfb_lips.jpg')
nails = Image.fromarray(
    np.maximum(np.array(mask('mpfb_fingernails.jpg')), np.array(mask('mpfb_toenails.jpg')))
)
lids = mask('mpfb_eyelids.jpg')
Image.merge('RGB', (lips, nails, lids)).save(OUT / 'peau-masques.png', optimize=False)
print('fini →', OUT)
