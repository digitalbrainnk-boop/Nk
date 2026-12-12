// Sous-titres karaoké de la vidéo lyrique (format ASS, dessinés par ffmpeg/libass) :
// le vers chanté se remplit d'or mot après mot, le vers suivant s'affiche en dessous.
import type { TimedLine } from "../lyrics/sections";
import type { VideoLayout } from "../types";

export const VIDEO_WIDTH = 720;
export const VIDEO_HEIGHT = 1280;
/** Police des paroles (fichier public/fonts/Manrope-ExtraBold.ttf). */
export const LYRICS_FONT = "Manrope ExtraBold";

/** Ligne de base du vers chanté (il grandit vers le haut) et haut du vers suivant. */
const ANCHORS: Record<VideoLayout, { current: number; next: number }> = {
  centre: { current: 955, next: 995 },
  pochette: { current: 955, next: 995 },
  fond: { current: 1015, next: 1055 },
};

/** Le vers reste affiché au plus ce temps après son dernier mot (sinon jusqu'au vers suivant). */
const HOLD = 2.5;
/** Il apparaît un peu avant son premier mot. */
const LEAD = 0.35;

function stamp(t: number): string {
  const cs = Math.max(0, Math.round(t * 100));
  const h = Math.floor(cs / 360000);
  const m = Math.floor((cs % 360000) / 6000);
  const s = Math.floor((cs % 6000) / 100);
  return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${String(cs % 100).padStart(2, "0")}`;
}

/** Texte sûr pour ASS : pas d'accolades (balises) ni de barres obliques inverses (\N, \h…). */
export function assText(text: string): string {
  return text.replace(/[{}\\]/g, "").replace(/\s+/g, " ").trim();
}

/**
 * Découpe le vers en syllabes karaoké {\kf} : avec les mots horodatés de Suno quand on les a,
 * sinon au prorata de la longueur des mots. Les durées sont arrondies sur des bornes cumulées
 * (au centième), pour ne pas dériver sur un long vers.
 */
function karaoke(line: TimedLine, start: number, end: number): string {
  const words = line.words?.length
    ? line.words.map((w) => ({ text: assText(w.word), at: w.startS })).filter((w) => w.text)
    : (() => {
        const parts = assText(line.text).split(" ").filter(Boolean);
        const weights = parts.map((p) => p.length + 1);
        const total = weights.reduce((a, b) => a + b, 0) || 1;
        const span = Math.max(0.5, line.endS - line.startS);
        let at = line.startS;
        return parts.map((text, i) => {
          const w = { text, at };
          at += (span * weights[i]) / total;
          return w;
        });
      })();
  if (!words.length) return "";
  const cs = (t: number) => Math.round((Math.min(end, Math.max(start, t)) - start) * 100);
  const lineEnd = Math.min(end, Math.max(line.endS, words[words.length - 1].at + 0.3));
  let out = "";
  const lead = cs(words[0].at);
  if (lead > 0) out += `{\\k${lead}}`;
  let prev = lead;
  words.forEach((w, i) => {
    const next = i + 1 < words.length ? cs(Math.max(w.at, words[i + 1].at)) : cs(lineEnd);
    const dur = Math.max(1, next - prev);
    out += `{\\kf${dur}}${w.text}${i + 1 < words.length ? " " : ""}`;
    prev += dur;
  });
  return out;
}

/** Fichier ASS complet pour une chanson de `duration` secondes. */
export function buildAss(lines: TimedLine[], opts: { layout: VideoLayout; duration: number }): string {
  const { current, next } = ANCHORS[opts.layout];
  const cx = VIDEO_WIDTH / 2;
  const clean = lines
    .map((l) => ({ ...l, text: assText(l.text), endS: l.endS > l.startS ? l.endS : l.startS + 2 }))
    .filter((l) => l.text && l.startS < opts.duration)
    .sort((a, b) => a.startS - b.startS);

  const events: string[] = [];
  let prevEnd = 0;
  clean.forEach((line, i) => {
    const following = clean[i + 1];
    // Un seul vers chanté à l'écran : il attend que le précédent ait disparu.
    const start = Math.max(0, line.startS - LEAD, prevEnd);
    let end = Math.min(opts.duration, line.endS + HOLD);
    if (following) end = Math.min(end, Math.max(line.endS, following.startS - LEAD));
    if (end <= start + 0.2) end = start + 0.2;
    prevEnd = end;
    events.push(`Dialogue: 1,${stamp(start)},${stamp(end)},Chante,,0,0,0,,{\\an2\\pos(${cx},${current})\\fad(150,120)}${karaoke(line, start, end)}`);
    // Vers suivant en attente, sauf avant un long passage instrumental.
    if (following && following.startS - line.endS < 8) {
      events.push(`Dialogue: 0,${stamp(start)},${stamp(end)},Suivant,,0,0,0,,{\\an8\\pos(${cx},${next})\\fad(150,0)}${following.text}`);
    }
  });

  return [
    "[Script Info]",
    "; DB.Mélo : vidéo lyrique",
    "ScriptType: v4.00+",
    `PlayResX: ${VIDEO_WIDTH}`,
    `PlayResY: ${VIDEO_HEIGHT}`,
    "WrapStyle: 0",
    "ScaledBorderAndShadow: yes",
    "YCbCr Matrix: TV.709",
    "",
    "[V4+ Styles]",
    "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
    // Couleurs &HAABBGGRR : chanté = or #F3C969, à chanter = blanc, contour encre #0B0B0F.
    `Style: Chante,${LYRICS_FONT},60,&H0069C9F3,&H00FFFFFF,&H000F0B0B,&H80000000,0,0,0,0,100,100,0,0,1,4,3,2,56,56,0,1`,
    `Style: Suivant,${LYRICS_FONT},38,&H38FFFFFF,&H38FFFFFF,&H000F0B0B,&H80000000,0,0,0,0,100,100,0,0,1,3,2,8,70,70,0,1`,
    "",
    "[Events]",
    "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
    ...events,
    "",
  ].join("\n");
}
