// Génère les portraits ORIGINAUX des 6 soldats (illustrations vectorielles
// dessinées pour le jeu : camouflage sahélien, drapeau sur l'épaule) et les
// icônes de l'application, puis les convertit en JPG/PNG avec Chromium.
//
// Usage : npm run portraits   (nécessite le paquet « playwright » et Chromium)
// Les fichiers produits sont déjà dans le dépôt : ce script ne sert qu'à les refaire.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const racine = join(import.meta.dirname, '..');
const dossierSoldats = join(racine, 'public/assets/soldats');
const dossierIcones = join(racine, 'public/assets/icones');
mkdirSync(dossierSoldats, { recursive: true });
mkdirSync(dossierIcones, { recursive: true });

// ---------- éléments communs ----------
const DRAPEAUX = {
  bf: `<rect width="66" height="22" fill="#ef2b2d"/><rect y="22" width="66" height="22" fill="#009e49"/>
       <path d="M33 13l2.6 8h8.4l-6.8 4.9 2.6 8L33 29l-6.8 4.9 2.6-8L22 21h8.4z" fill="#fcd116"/>`,
  mali: `<rect width="22" height="44" fill="#14b53a"/><rect x="22" width="22" height="44" fill="#fcd116"/><rect x="44" width="22" height="44" fill="#ce1126"/>`,
  niger: `<rect width="66" height="14.7" fill="#e05206"/><rect y="14.7" width="66" height="14.7" fill="#fff"/><rect y="29.4" width="66" height="14.6" fill="#0db02b"/>
          <circle cx="33" cy="22" r="5" fill="#e05206"/>`,
};

function camouflage(id, c) {
  return `<pattern id="${id}" width="90" height="90" patternUnits="userSpaceOnUse">
    <rect width="90" height="90" fill="${c[0]}"/>
    <path d="M5 10c12-8 26 2 22 12s-18 10-24 4-6-12 2-16z" fill="${c[1]}"/>
    <path d="M50 4c14-2 24 8 18 16s-20 4-24-2 0-13 6-14z" fill="${c[2]}"/>
    <path d="M30 40c10-6 24-2 26 8s-10 16-20 14-14-16-6-22z" fill="${c[3]}"/>
    <path d="M66 52c10-4 22 4 20 14s-16 12-22 6-6-16 2-20z" fill="${c[1]}"/>
    <path d="M8 62c8-6 20 0 18 10s-14 12-20 6-4-12 2-16z" fill="${c[2]}"/>
    <path d="M40 76c6-2 14 2 12 8s-10 6-14 2-2-8 2-10z" fill="${c[3]}"/>
  </pattern>`;
}
const CAMO_SAHEL = ['#a88b5a', '#c9a66b', '#7d6a43', '#5e4b2e'];
const CAMO_CASQUE = ['#8a7a4e', '#a8955f', '#6a5c39', '#4f4429'];

function fond(theme) {
  const t = {
    aube: ['#f2b25c', '#d9733a', '#7c3a1f', '#5a2c18'],
    harmattan: ['#e9cf9a', '#c9a46a', '#9a7448', '#6f5233'],
    fleuve: ['#f0a85a', '#b8603a', '#3f6f86', '#2b4f63'],
    laterite: ['#e98a4a', '#b5532a', '#7c3a1f', '#4e2414'],
    desert: ['#f6d79a', '#e2a63b', '#b77b3f', '#8a5a2e'],
    savane: ['#f4c27a', '#c98a46', '#5f6a33', '#3f4a22'],
  }[theme];
  return `<defs><linearGradient id="ciel" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${t[0]}"/><stop offset="0.62" stop-color="${t[1]}"/></linearGradient></defs>
    <rect width="512" height="512" fill="url(#ciel)"/>
    <circle cx="400" cy="150" r="46" fill="#fff3d6" opacity="0.55"/>
    <path d="M0 330 C90 300 160 318 240 300 C330 280 420 300 512 290 L512 512 L0 512 Z" fill="${t[2]}"/>
    <path d="M0 370 C110 350 190 372 300 356 C390 344 450 360 512 352 L512 512 L0 512 Z" fill="${t[3]}"/>`;
}

const acacia = (x, y, e = 1) => `<g transform="translate(${x} ${y}) scale(${e})" fill="#2a1d12" opacity="0.75">
  <path d="M-2 0 L2 0 L3 -46 L-3 -46 Z"/><path d="M0 -40 L-24 -58 M0 -42 L22 -60" stroke="#2a1d12" stroke-width="3"/>
  <ellipse cx="0" cy="-64" rx="52" ry="10"/><ellipse cx="-18" cy="-70" rx="26" ry="7"/><ellipse cx="20" cy="-71" rx="24" ry="7"/></g>`;

const architectureTerre = `<g fill="#7a4e2c" opacity="0.85">
  <path d="M30 330 L30 268 L44 262 L44 250 L52 250 L52 262 L70 262 L70 330 Z"/>
  <path d="M80 330 L80 230 L90 220 L90 205 L98 205 L98 220 L108 230 L108 330 Z"/>
  <rect x="84" y="245" width="4" height="12" fill="#3e2716"/><rect x="98" y="262" width="4" height="12" fill="#3e2716"/>
  <path d="M90 236 L80 236 M108 252 L118 252 M108 280 L118 280" stroke="#5a3820" stroke-width="3"/>
  <path d="M118 330 L118 284 L160 284 L160 330 Z"/></g>`;

const fleuveFond = `<path d="M0 352 C120 340 260 350 512 336 L512 372 C300 380 150 372 0 384 Z" fill="#5f9bb5" opacity="0.8"/>`;

const drone = `<g transform="translate(110 120)" fill="#1b1f22" opacity="0.85">
  <rect x="-18" y="-5" width="36" height="10" rx="4"/><path d="M-30 -9 L-10 -2 M30 -9 L10 -2" stroke="#1b1f22" stroke-width="3"/>
  <ellipse cx="-32" cy="-10" rx="14" ry="3"/><ellipse cx="32" cy="-10" rx="14" ry="3"/>
  <circle cx="0" cy="7" r="3" fill="#e2a63b"/></g>`;

function teinte(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.max(0, Math.min(255, Math.round(v * f))));
  return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
}

// ---------- les 6 soldats (fiction) ----------
const SOLDATS = [
  { id: 'zongo', nom: 'ZONGO', pays: 'bf', peau: '#5f3b26', theme: 'aube', coiffe: 'casque', barbe: 'moustache', extra: 'sangle', rang: 3, decor: acacia(80, 336, 1.1) },
  { id: 'sawadogo', nom: 'SAWADOGO', pays: 'bf', peau: '#6e4429', theme: 'harmattan', coiffe: 'cheich', barbe: 'aucune', extra: 'jumelles', rang: 2, sourire: true, decor: acacia(430, 330, 0.8) },
  { id: 'ouedraogo', nom: 'OUÉDRAOGO', pays: 'bf', peau: '#4e3020', theme: 'savane', coiffe: 'casque-lunettes', barbe: 'aucune', extra: 'radio', rang: 1, lunettes: true, decor: drone },
  { id: 'diallo', nom: 'DIALLO', pays: 'mali', peau: '#553521', theme: 'fleuve', coiffe: 'chapeau', barbe: 'courte', extra: 'filet', rang: 2, decor: fleuveFond },
  { id: 'maiga', nom: 'MAÏGA', pays: 'mali', peau: '#6a432b', theme: 'laterite', coiffe: 'casque', barbe: 'pleine', extra: 'cartouchiere', rang: 3, large: true, decor: acacia(450, 340, 1) },
  { id: 'zara', nom: 'ZARA', pays: 'niger', peau: '#5c3a25', theme: 'desert', coiffe: 'casque-tresses', barbe: 'aucune', extra: 'medecin', rang: 2, femme: true, decor: architectureTerre },
];

function coiffe(s) {
  const casque = (motif = 'url(#camo-casque)') => `
    <path d="M166 222 C162 140 206 100 256 100 C306 100 350 140 346 222 Z" fill="${motif}" stroke="#2d2717" stroke-width="3"/>
    <path d="M156 222 C200 210 312 210 356 222 L352 236 C310 226 202 226 160 236 Z" fill="#4f4429"/>
    <path d="M186 160 C220 146 292 146 326 160" stroke="#3b331f" stroke-width="5" fill="none" opacity="0.6"/>`;
  switch (s.coiffe) {
    case 'casque':
      return casque();
    case 'casque-lunettes':
      return `${casque()}<g transform="translate(0 -6)">
        <rect x="196" y="150" width="120" height="30" rx="14" fill="#1d2326" stroke="#0e1112" stroke-width="3"/>
        <rect x="204" y="155" width="48" height="20" rx="9" fill="#3f6f86"/><rect x="260" y="155" width="48" height="20" rx="9" fill="#3f6f86"/>
        <path d="M210 158 L224 158" stroke="#bfe6f5" stroke-width="3"/><path d="M266 158 L280 158" stroke="#bfe6f5" stroke-width="3"/></g>`;
    case 'casque-tresses':
      return `<path d="M174 236 C166 270 170 300 182 318 L196 310 C186 290 184 262 190 238 Z" fill="#1a110b"/>
        <path d="M338 236 C346 270 342 300 330 318 L316 310 C326 290 328 262 322 238 Z" fill="#1a110b"/>
        <circle cx="184" cy="322" r="8" fill="#1a110b"/><circle cx="328" cy="322" r="8" fill="#1a110b"/>
        ${casque()}
        <rect x="226" y="132" width="60" height="26" rx="5" fill="#1f5a3a" stroke="#0e2a1b" stroke-width="2"/>
        <path d="M256 152 C244 142 236 136 242 130 C247 126 253 129 256 134 C259 129 265 126 270 130 C276 136 268 142 256 152 Z" fill="#ffffff"/>`;
    case 'chapeau':
      return `<ellipse cx="256" cy="196" rx="132" ry="26" fill="url(#camo-casque)" stroke="#2d2717" stroke-width="3"/>
        <path d="M186 196 C186 132 216 112 256 112 C296 112 326 132 326 196 Z" fill="url(#camo-casque)" stroke="#2d2717" stroke-width="3"/>
        <path d="M188 178 C230 168 282 168 324 178 L324 190 C282 182 230 182 188 190 Z" fill="#4f4429"/>`;
    case 'cheich':
      return `<path d="M158 250 C150 150 200 104 256 104 C312 104 362 150 354 250 C346 214 326 190 300 182 C276 176 236 176 212 182 C186 190 166 214 158 250 Z" fill="#d8c29a" stroke="#8a7350" stroke-width="3"/>
        <path d="M180 150 C220 130 296 130 334 152" stroke="#b9a175" stroke-width="6" fill="none"/>
        <path d="M168 190 C210 168 300 168 346 192" stroke="#b9a175" stroke-width="6" fill="none"/>`;
    default:
      return '';
  }
}

function visage(s) {
  const p = s.peau;
  const ombre = teinte(p, 0.78);
  const clair = teinte(p, 1.18);
  const yeux = s.femme
    ? `<path d="M210 240 C220 232 236 232 244 240 C236 246 220 246 210 240 Z" fill="#f4ede2"/><circle cx="228" cy="240" r="6" fill="#1a110b"/>
       <path d="M268 240 C276 232 292 232 302 240 C292 246 276 246 268 240 Z" fill="#f4ede2"/><circle cx="284" cy="240" r="6" fill="#1a110b"/>
       <path d="M208 238 L204 234 M304 238 L308 234" stroke="#1a110b" stroke-width="2"/>`
    : `<path d="M212 242 C222 235 236 235 244 242 C236 247 222 247 212 242 Z" fill="#f4ede2"/><circle cx="229" cy="242" r="6" fill="#1a110b"/>
       <path d="M268 242 C276 235 290 235 300 242 C290 247 276 247 268 242 Z" fill="#f4ede2"/><circle cx="284" cy="242" r="6" fill="#1a110b"/>`;
  const sourcils = `<path d="M206 ${s.femme ? 224 : 226} C218 ${s.femme ? 216 : 219} 234 ${s.femme ? 216 : 218} 246 ${s.femme ? 222 : 224}" stroke="#1a110b" stroke-width="${s.femme ? 4 : 6}" fill="none" stroke-linecap="round"/>
    <path d="M266 ${s.femme ? 222 : 224} C278 ${s.femme ? 216 : 218} 294 ${s.femme ? 216 : 219} 306 ${s.femme ? 224 : 226}" stroke="#1a110b" stroke-width="${s.femme ? 4 : 6}" fill="none" stroke-linecap="round"/>`;
  const bouche = s.sourire
    ? `<path d="M234 296 C246 308 266 308 278 296" stroke="#3a1f14" stroke-width="5" fill="none" stroke-linecap="round"/>`
    : `<path d="M236 298 C248 302 264 302 276 298" stroke="#3a1f14" stroke-width="5" fill="none" stroke-linecap="round"/>`;
  const levres = s.femme ? `<path d="M236 296 C248 292 264 292 276 296 C266 306 246 306 236 296 Z" fill="${teinte(p, 0.7)}"/>` : '';
  const barbe = {
    aucune: '',
    moustache: `<path d="M230 288 C242 280 270 280 282 288 C272 292 240 292 230 288 Z" fill="#1a110b"/>`,
    courte: `<path d="M196 270 C200 318 226 338 256 338 C286 338 312 318 316 270 C306 300 286 318 256 318 C226 318 206 300 196 270 Z" fill="#1a110b" opacity="0.85"/>
      <path d="M232 288 C244 282 268 282 280 288" stroke="#1a110b" stroke-width="5" fill="none"/>`,
    pleine: `<path d="M184 252 C186 320 220 352 256 352 C292 352 326 320 328 252 C318 290 296 312 256 314 C216 312 194 290 184 252 Z" fill="#1a110b"/>
      <path d="M228 288 C242 280 270 280 284 288 C272 294 240 294 228 288 Z" fill="#1a110b"/>`,
  }[s.barbe];
  const lunettes = s.lunettes
    ? `<g fill="none" stroke="#1d2326" stroke-width="4"><rect x="204" y="228" width="46" height="30" rx="10"/><rect x="262" y="228" width="46" height="30" rx="10"/><path d="M250 240 L262 240"/></g>`
    : '';
  const boucles = s.femme ? `<circle cx="180" cy="282" r="5" fill="#e2a63b"/><circle cx="332" cy="282" r="5" fill="#e2a63b"/>` : '';
  return `
    <rect x="222" y="300" width="68" height="70" fill="${ombre}"/>
    <ellipse cx="180" cy="252" rx="14" ry="22" fill="${ombre}"/><ellipse cx="332" cy="252" rx="14" ry="22" fill="${ombre}"/>
    <ellipse cx="256" cy="244" rx="${s.femme ? 74 : 78}" ry="${s.femme ? 92 : 96}" fill="${p}"/>
    <path d="M256 150 C220 150 196 180 190 220 C200 190 226 172 256 172 Z" fill="${clair}" opacity="0.35"/>
    <path d="M318 200 C330 240 326 300 290 330 C318 290 322 250 318 200 Z" fill="${ombre}" opacity="0.6"/>
    ${sourcils}${yeux}${lunettes}
    <path d="M256 246 L248 276 C252 282 262 282 266 276 Z" fill="${ombre}"/>
    <path d="M244 278 C250 286 262 286 268 278" stroke="${teinte(p, 0.6)}" stroke-width="3" fill="none"/>
    ${levres}${bouche}${barbe}${boucles}`;
}

function corps(s) {
  const l = s.large ? 18 : 0;
  const epaules = `<path d="M${10 - l} 512 L${28 - l} 424 C${56 - l} 376 ${130 - l} 352 196 346 L316 346 C${382 + l} 352 ${456 + l} 376 ${484 + l} 424 L${502 + l} 512 Z" fill="url(#camo)" stroke="#2d2717" stroke-width="3"/>`;
  const col = `<path d="M206 346 L256 392 L306 346 L324 356 L256 420 L188 356 Z" fill="url(#camo)" stroke="#2d2717" stroke-width="2"/>`;
  const gilet = `<path d="M146 512 L152 404 C176 380 210 372 236 372 L256 398 L276 372 C302 372 336 380 360 404 L366 512 Z" fill="#5d5236" stroke="#2d2717" stroke-width="3"/>
    <rect x="162" y="452" width="52" height="60" rx="6" fill="#4d442c" stroke="#2d2717" stroke-width="2"/>
    <rect x="230" y="452" width="52" height="60" rx="6" fill="#4d442c" stroke="#2d2717" stroke-width="2"/>
    <rect x="298" y="452" width="52" height="60" rx="6" fill="#4d442c" stroke="#2d2717" stroke-width="2"/>
`;
  const bande = `<rect x="200" y="414" width="112" height="24" rx="3" fill="#c9b48a" stroke="#2d2717" stroke-width="2"/>
    <text x="256" y="432" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-weight="700" font-size="${s.nom.length >= 8 ? 13 : 16}" fill="#1b1408" letter-spacing="1">${s.nom}</text>`;
  const rang = Array.from({ length: s.rang }, (_, i) => `<path d="M${238} ${398 - i * 8} l18 -9 l18 9 v5 l-18 -9 l-18 9 z" fill="#e2a63b"/>`).join('');
  const drapeau = `<g transform="translate(${392 + l / 2} 402) rotate(-14)">
      <rect x="-5" y="-5" width="76" height="54" rx="6" fill="#4f4429" stroke="#2d2717" stroke-width="2"/>
      <g>${DRAPEAUX[s.pays]}</g>
      <rect x="-2" y="-2" width="70" height="48" rx="4" fill="none" stroke="#c9b48a" stroke-width="2" stroke-dasharray="4 3"/></g>`;
  const extra = {
    sangle: `<path d="M120 380 L380 512 L404 512 L134 368 Z" fill="#2f2a1c" stroke="#191510" stroke-width="2"/>
      <rect x="250" y="436" width="22" height="14" fill="#8a8a7a" transform="rotate(27 260 442)"/>`,
    jumelles: `<path d="M210 372 C214 430 298 430 302 372" stroke="#191510" stroke-width="5" fill="none"/>
      <g transform="translate(226 446)"><rect width="26" height="40" rx="8" fill="#1f2326"/><rect x="34" width="26" height="40" rx="8" fill="#1f2326"/><rect x="20" y="10" width="20" height="14" fill="#2e3438"/>
      <circle cx="13" cy="36" r="8" fill="#3f6f86"/><circle cx="47" cy="36" r="8" fill="#3f6f86"/></g>`,
    radio: `<rect x="120" y="374" width="34" height="56" rx="5" fill="#2b3134" stroke="#111" stroke-width="2"/><path d="M134 374 L120 250" stroke="#111" stroke-width="5"/>
      <circle cx="120" cy="248" r="5" fill="#d9483b"/><rect x="126" y="384" width="22" height="10" fill="#4caf6a"/>`,
    filet: Array.from({ length: 16 }, (_, i) => {
      const x = 150 + i * 14;
      return `<path d="M${x} 352 q ${i % 2 ? 6 : -6} 30 ${i % 3 ? 4 : -4} 58" stroke="${['#6b7a3a', '#8a7a4e', '#4f5a2a'][i % 3]}" stroke-width="7" fill="none" stroke-linecap="round"/>`;
    }).join(''),
    cartouchiere: `<path d="M110 372 L392 512 L424 512 L126 356 Z" fill="#3b311e" stroke="#191510" stroke-width="2"/>
      ${Array.from({ length: 11 }, (_, i) => `<rect x="${136 + i * 24}" y="${364 + i * 12}" width="9" height="24" rx="3" fill="#d4a73c" transform="rotate(27 ${140 + i * 24} ${376 + i * 12})"/>`).join('')}`,
    medecin: `<g transform="translate(122 414)"><rect width="64" height="56" rx="8" fill="#1f5a3a" stroke="#0e2a1b" stroke-width="3"/>
      <path d="M32 44 C18 34 10 26 14 18 C18 12 26 13 32 20 C38 13 46 12 50 18 C54 26 46 34 32 44 Z" fill="#fff"/>
      <path d="M10 30 L22 30 L26 22 L32 38 L36 30 L54 30" stroke="#1f5a3a" stroke-width="3" fill="none"/></g>
      <path d="M150 380 L150 414" stroke="#191510" stroke-width="5"/>`,
  }[s.extra];
  return { avant: epaules + col + gilet, apres: extra + bande + rang + drapeau };
}

function svgSoldat(s) {
  const c = corps(s);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <!-- Portrait original de fiction (AES LIB GAME) : ${s.nom} -->
  <defs>${camouflage('camo', CAMO_SAHEL)}${camouflage('camo-casque', CAMO_CASQUE)}
    <radialGradient id="vignette" cx="50%" cy="45%" r="70%"><stop offset="0.6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.55"/></radialGradient>
  </defs>
  ${fond(s.theme)}${s.decor ?? ''}
  ${c.avant}
  ${visage(s)}
  ${coiffe(s)}
  ${c.apres}
  <rect width="512" height="512" fill="url(#vignette)"/>
  </svg>`;
}

// ---------- rendu avec Chromium ----------
const require = createRequire(import.meta.url);
let playwright;
try {
  playwright = require('playwright');
} catch {
  console.error('Le paquet « playwright » est nécessaire : npm i -D playwright (puis npx playwright install chromium).');
  process.exit(1);
}
const options = process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {};
const navigateur = await playwright.chromium.launch(options);
const page = await navigateur.newPage({ viewport: { width: 512, height: 512 }, deviceScaleFactor: 1 });

async function rendre(svg, taille, fichier, type, fondPage = 'transparent') {
  await page.setViewportSize({ width: taille, height: taille });
  await page.setContent(
    `<!doctype html><html><body style="margin:0;background:${fondPage}"><div id="c" style="width:${taille}px;height:${taille}px">${svg.replace('<svg ', `<svg style="width:${taille}px;height:${taille}px;display:block" `)}</div></body></html>`,
  );
  const tampon = await page.locator('#c').screenshot(type === 'jpeg' ? { type: 'jpeg', quality: 86 } : { type: 'png', omitBackground: fondPage === 'transparent' });
  writeFileSync(fichier, tampon);
  console.log('✓', fichier.replace(racine + '/', ''), `${(tampon.length / 1024).toFixed(0)} Ko`);
}

for (const s of SOLDATS) {
  const svg = svgSoldat(s);
  await rendre(svg, 512, join(dossierSoldats, `${s.id}.jpg`), 'jpeg', '#151b20');
}

// Icônes : emblème sur fond ardoise (normale) et version « maskable » (zone sûre de 80 %).
const embleme = readFileSync(join(dossierIcones, 'embleme.svg'), 'utf8').replace(/<\?xml[^>]*>/, '');
const icone = (marge) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs><radialGradient id="f" cx="50%" cy="35%" r="75%"><stop offset="0" stop-color="#2b363e"/><stop offset="1" stop-color="#0f1418"/></radialGradient></defs>
   <rect width="512" height="512" rx="${marge > 60 ? 0 : 96}" fill="url(#f)"/>
   <g transform="translate(${marge} ${marge}) scale(${(512 - 2 * marge) / 256})">${embleme.replace(/<svg[^>]*>/, '').replace('</svg>', '')}</g></svg>`;
await rendre(icone(40), 192, join(dossierIcones, 'icone-192.png'), 'png');
await rendre(icone(40), 512, join(dossierIcones, 'icone-512.png'), 'png');
await rendre(icone(96), 512, join(dossierIcones, 'icone-maskable-512.png'), 'png', '#0f1418');
await navigateur.close();
