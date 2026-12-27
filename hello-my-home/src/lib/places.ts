import type { Locale } from './i18n/types'

/** Identique à private.norm_place() dans la base : « Patte d’Oie » → « patte d oie ». */
export function normalizePlace(text: string) {
  return text
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/œ/gi, 'oe').replace(/æ/gi, 'ae').replace(/ß/g, 'ss')
    .replace(/[łđøıðŁĐØÐ]/g, (c) => ({ ł: 'l', đ: 'd', ø: 'o', ı: 'i', ð: 'd', Ł: 'l', Đ: 'd', Ø: 'o', Ð: 'd' })[c]!)
    .toLowerCase()
    .replace(/[\s!-/:-@[-`{-~’‘]+/g, ' ')
    .trim()
}

const CODES = ('BF CI SN ML NE TG BJ GN GH NG CM GA CG CD TD CF MR MA DZ TN EG FR BE CH LU CA US GB ' +
  'AD AE AF AG AI AL AM AO AR AS AT AU AW AZ BA BB BD BG BH BI BL BM BN BO BQ BR BS BT BW BY BZ CK CL CN CO CR CU CV CW CY CZ DE DJ DK DM DO EC EE ER ES ET FI FJ FK FM FO GD GE GF GG GI GL GM GP GQ GR GT GU GW GY HK HN HR HT HU ID IE IL IM IN IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LV LY MC MD ME MF MG MH MK MM MN MO MP MQ MS MT MU MV MW MX MY MZ NA NC NI NL NO NP NR NZ OM PA PE PF PG PH PK PL PM PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SI SK SL SM SO SR SS ST SV SX SY SZ TC TH TJ TL TM TO TR TT TV TW TZ UA UG UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW').split(' ')

export function countryName(code: string, locale: Locale) {
  return new Intl.DisplayNames([locale], { type: 'region' }).of(code) ?? code
}
/** Pays du monde entier ; les plus demandés d'abord. */
export function countries(locale: Locale) {
  const all = CODES.map((code) => ({ code, name: countryName(code, locale) }))
  return [...all.slice(0, 28), ...all.slice(28).sort((a, b) => a.name.localeCompare(b.name, locale))]
}
export const isCountry = (code: string) => CODES.includes(code)

// Points de départ pour l'autocomplétion. Les lieux des annonces publiées s'y ajoutent
// automatiquement, et toute autre ville peut être saisie librement.
export const PLACES: Record<string, Record<string, { at: [number, number]; areas: string[] }>> = {
  BF: {
    Ouagadougou: { at: [12.3714, -1.5197], areas: ['Ouaga 2000', "Patte d'Oie", 'Dassasgho', 'Zone du Bois', 'Gounghin', 'Tampouy', 'Pissy', 'Karpala', 'Somgandé', 'Wemtenga', 'Cissin', 'Tanghin', 'Koulouba', 'Saaba', 'Balkuy', 'Kossodo', '1200 Logements'] },
    'Bobo-Dioulasso': { at: [11.1771, -4.2979], areas: ['Secteur 22', 'Sarfalao', 'Accart-Ville', 'Belle Ville', 'Lafiabougou', 'Ouezzin-Ville', 'Colma', 'Diarradougou', 'Bindougousso', 'Kuinima'] },
    Koudougou: { at: [12.2526, -2.3627], areas: ['Secteur 1', 'Secteur 5', 'Burkina', 'Dapoya'] },
    Banfora: { at: [10.6333, -4.7667], areas: ['Secteur 1', 'Secteur 7'] },
  },
  CI: {
    Abidjan: { at: [5.36, -4.0083], areas: ['Cocody', 'Angré', 'Riviera Palmeraie', 'Riviera Faya', 'Deux-Plateaux', 'Marcory', 'Yopougon', 'Koumassi', 'Treichville', 'Plateau', 'Bingerville', 'Abobo'] },
    Bouaké: { at: [7.69, -5.03], areas: ['Air France', 'Koko', 'Nimbo'] },
  },
  SN: { Dakar: { at: [14.7167, -17.4677], areas: ['Almadies', 'Ngor', 'Ouakam', 'Mermoz', 'Point E', 'Yoff', 'Sacré-Cœur', 'Parcelles Assainies'] } },
  ML: { Bamako: { at: [12.6392, -8.0029], areas: ['ACI 2000', 'Badalabougou', 'Kalaban Coura', 'Hippodrome', 'Faladié'] } },
  TG: { Lomé: { at: [6.1725, 1.2314], areas: ['Agoè', 'Bè', 'Tokoin', 'Adidogomé'] } },
  BJ: { Cotonou: { at: [6.3703, 2.3912], areas: ['Haie Vive', 'Fidjrossè', 'Akpakpa', 'Cadjèhoun'] } },
  FR: {
    Paris: { at: [48.8566, 2.3522], areas: ['11e arrondissement', '18e arrondissement', '20e arrondissement', 'Belleville', 'Montmartre', 'Bastille', 'Batignolles'] },
    Lyon: { at: [45.764, 4.8357], areas: ['Croix-Rousse', 'Part-Dieu', 'Confluence', 'Guillotière'] },
    Marseille: { at: [43.2965, 5.3698], areas: ['Vieux-Port', 'Castellane', 'La Joliette'] },
  },
  CA: { Montréal: { at: [45.5019, -73.5674], areas: ['Plateau-Mont-Royal', 'Rosemont', 'Villeray', 'Côte-des-Neiges', 'Hochelaga', 'Verdun', 'Griffintown'] } },
  BE: { Bruxelles: { at: [50.8503, 4.3517], areas: ['Ixelles', 'Saint-Gilles', 'Etterbeek', 'Schaerbeek'] } },
}

/** « Ouagadougou, Burkina Faso » → { city: 'Ouagadougou', country: 'BF' }. */
export function parseCity(text: string, locale: Locale): { city: string; country?: string } {
  const i = text.lastIndexOf(',')
  if (i > 0) {
    const tail = normalizePlace(text.slice(i + 1))
    const code = CODES.find((c) => normalizePlace(countryName(c, locale)) === tail)
    if (code) return { city: text.slice(0, i).trim(), country: code }
  }
  return { city: text.trim() }
}
