// Export PNG : on dessine le SVG du personnage dans un <canvas>, puis on télécharge l'image.
// Tout se passe dans le navigateur, sans serveur ni service extérieur.
import type { CharacterData } from '@atelier/shared';
import { getStylePack } from '../styles';

export async function downloadCharacterPng(character: CharacterData, fileName: string, width = 800) {
  const svg = getStylePack(character.style).render(character, { idPrefix: 'png', background: true });
  // Taille réelle en pixels (le SVG fait 400 × 560 unités).
  const height = Math.round((width * 560) / 400);
  const sized = svg.replace('<svg', `<svg width="${width}" height="${height}"`);
  const url = URL.createObjectURL(new Blob([sized], { type: 'image/svg+xml' }));
  try {
    const img = new Image();
    img.decoding = 'async';
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Image illisible'));
      img.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(img, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('Export impossible');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    // Nom de fichier sans accents ni caractères spéciaux (plus sûr sous Windows).
    link.download =
      fileName
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9 _-]/g, '')
        .trim()
        .replace(/\s+/g, '-') + '.png';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 2000);
  } finally {
    URL.revokeObjectURL(url);
  }
}
