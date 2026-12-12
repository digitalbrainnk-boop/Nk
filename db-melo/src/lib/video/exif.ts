// Orientation EXIF d'une photo JPEG (les téléphones enregistrent souvent l'image couchée
// avec une simple étiquette « à tourner ») et filtre ffmpeg qui la redresse.

/** Valeur 1 à 8 de l'étiquette Orientation (0x0112), 1 si absente ou illisible. */
export function jpegOrientation(b: Uint8Array): number {
  if (b[0] !== 0xff || b[1] !== 0xd8) return 1;
  let i = 2;
  while (i + 4 <= b.length) {
    if (b[i] !== 0xff) return 1;
    const marker = b[i + 1];
    if (marker === 0xda || marker === 0xd9) return 1; // début de l'image : pas d'EXIF avant
    const len = (b[i + 2] << 8) | b[i + 3];
    if (len < 2) return 1;
    if (marker === 0xe1 && String.fromCharCode(...b.subarray(i + 4, i + 10)) === "Exif\0\0") {
      return tiffOrientation(b.subarray(i + 10, i + 2 + len));
    }
    i += 2 + len;
  }
  return 1;
}

function tiffOrientation(t: Uint8Array): number {
  if (t.length < 8) return 1;
  const le = t[0] === 0x49 && t[1] === 0x49; // « II » : petit-boutiste ; « MM » : gros-boutiste
  if (!le && !(t[0] === 0x4d && t[1] === 0x4d)) return 1;
  const u16 = (o: number) => (o + 2 <= t.length ? (le ? t[o] | (t[o + 1] << 8) : (t[o] << 8) | t[o + 1]) : 0);
  const u32 = (o: number) => (o + 4 <= t.length ? (le ? u16(o) + u16(o + 2) * 65536 : u16(o) * 65536 + u16(o + 2)) : 0);
  const ifd = u32(4);
  const count = u16(ifd);
  for (let n = 0; n < count; n++) {
    const e = ifd + 2 + n * 12;
    if (e + 12 > t.length) break;
    if (u16(e) === 0x0112) {
      const v = u16(e + 8);
      return v >= 1 && v <= 8 ? v : 1;
    }
  }
  return 1;
}

/** Filtres ffmpeg qui appliquent l'orientation (vide pour 1). */
export function orientationFilter(o: number): string[] {
  switch (o) {
    case 2:
      return ["hflip"];
    case 3:
      return ["hflip", "vflip"];
    case 4:
      return ["vflip"];
    case 5:
      return ["transpose=0"]; // rotation horaire + miroir
    case 6:
      return ["transpose=1"]; // 90° horaire
    case 7:
      return ["transpose=3"];
    case 8:
      return ["transpose=2"]; // 90° antihoraire
    default:
      return [];
  }
}
