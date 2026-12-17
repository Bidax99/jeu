#!/usr/bin/env python3
"""Télécharge et prépare les textures de matières du style 3D (Poly Haven, licence CC0).

Le résultat est déjà dans le dépôt (client/public/textures/) : on ne relance ce script que
pour changer de matières. Le jeu reste 100 % hors ligne.

Pour chaque matière, on fabrique deux images de 1024 px :
  <nom>-mat.jpg  R = motif en niveaux de gris (la couleur vient du joueur),
                 V = rugosité, B = occlusion ambiante
  <nom>-nor.jpg  carte de normales (relief)

Usage : python3 outils/telecharger-textures.py
"""
import io
import json
import urllib.request
from pathlib import Path

import numpy as np
from PIL import Image

OUT = Path(__file__).resolve().parent.parent / 'client' / 'public' / 'textures'
OUT.mkdir(parents=True, exist_ok=True)

# nom dans le jeu → identifiant Poly Haven
MATIERES = {
    'toile': 'rough_linen',
    'coton': 'cotton_jersey',
    'denim': 'denim_fabric',
    'laine': 'knitted_fleece',
    'soie': 'crepe_satin',
    'velours': 'velour_velvet',
    'cuir': 'brown_leather',
    'metal': 'metal_plate_02',
}


def get(url: str) -> bytes:
    req = urllib.request.Request(url, headers={'User-Agent': 'atelier-des-heros-outil'})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()


def image(data: bytes, mode: str) -> Image.Image:
    return Image.open(io.BytesIO(data)).convert(mode).resize((1024, 1024), Image.LANCZOS)


credits = []
for nom, pid in MATIERES.items():
    files = json.loads(get(f'https://api.polyhaven.com/files/{pid}'))
    url = lambda k: files[k]['1k']['jpg']['url']  # noqa: E731
    diff = np.asarray(image(get(url('Diffuse')), 'L'), dtype=np.float32)
    rough = image(get(url('Rough')), 'L')
    ao = image(get(url('AO')), 'L') if 'AO' in files else Image.new('L', (1024, 1024), 255)
    nor = image(get(url('nor_gl')), 'RGB')
    # Motif normalisé autour de 200/255 : la couleur choisie par le joueur reste fidèle.
    motif = np.clip(diff / max(diff.mean(), 1) * 200, 0, 255).astype(np.uint8)
    Image.merge('RGB', (Image.fromarray(motif), rough, ao)).save(OUT / f'{nom}-mat.jpg', quality=88)
    nor.save(OUT / f'{nom}-nor.jpg', quality=90)
    credits.append(f'- `{nom}` : « {pid} », https://polyhaven.com/a/{pid} (CC0)')
    print('ok', nom)

# Environnements lumineux (HDRI) : la lumière et les reflets de chaque décor.
HDRI = {
    'studio': 'studio_small_08',
    'prairie': 'meadow_2',
    'foret': 'forest_slope',
    'chateau': 'castle_zavelstein_cellar',
    'nuit': 'satara_night',
    'neon': 'neon_photostudio',
}
HDR_OUT = OUT.parent / 'hdri'
HDR_OUT.mkdir(exist_ok=True)
for nom, pid in HDRI.items():
    files = json.loads(get(f'https://api.polyhaven.com/files/{pid}'))
    (HDR_OUT / f'{nom}.hdr').write_bytes(get(files['hdri']['1k']['hdr']['url']))
    credits.append(f'- HDRI `{nom}` : « {pid} », https://polyhaven.com/a/{pid} (CC0)')
    print('ok hdri', nom)

(OUT / 'CREDITS.md').write_text(
    '# Textures et éclairages\n\nTous viennent de Poly Haven, sous licence CC0 (domaine public).\n\n'
    + '\n'.join(credits)
    + '\n'
)
