import sharp from 'sharp'
import { describe, expect, it } from 'vitest'
import { boxAround, distanceKm } from '@/lib/geo'
import { cleanImage, perceptualHash } from '@/lib/images'
import { convert, formatMoney, moveInTotal } from '@/lib/money'
import { normalizePlace, parseCity } from '@/lib/places'
import { looksLikePaymentRequest } from '@/lib/scam'
import { detailsStep, phone, searchInput, visitInput } from '@/lib/schemas'
import { safeNext } from '@/lib/session'

describe('images', () => {
  const photo = (size = 2400) => sharp({ create: { width: size, height: 1800, channels: 3, background: '#456' } })
    .composite([{ input: Buffer.from('<svg width="800" height="900"><rect width="800" height="900" fill="#fa3"/></svg>'), left: 300, top: 200 }])
  it('supprime EXIF et GPS et réduit la taille', async () => {
    const raw = await photo().withExif({ IFD0: { Artist: 'SECRET' }, IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '12/1 18/1 0/1' } }).jpeg().toBuffer()
    expect((await sharp(raw).metadata()).exif).toBeDefined()
    const { data, width } = await cleanImage(raw, 1600)
    const meta = await sharp(data).metadata()
    expect([meta.exif, meta.xmp, meta.iptc]).toEqual([undefined, undefined, undefined])
    expect(data.includes('SECRET')).toBe(false)
    expect([meta.format, width]).toEqual(['webp', 1600])
  })
  it('refuse ce qui n’est pas une image', async () => {
    await expect(cleanImage(Buffer.from('<script>alert(1)</script>'), 100)).rejects.toThrow()
  })
  it('reconnaît une photo recompressée', async () => {
    const a = await perceptualHash(await photo().jpeg().toBuffer()), b = await perceptualHash(await sharp(await photo().png().toBuffer()).resize(700).jpeg({ quality: 40 }).toBuffer())
    expect(a).toHaveLength(64)
    expect([...a].filter((c, i) => c !== b[i]).length).toBeLessThanOrEqual(5)
  })
})
describe('argent', () => {
  it('additionne le budget d’entrée', () => expect(moveInTotal({ monthly_rent: 150000, deposit: 300000, advance: 150000, charges: 5000, agency_fee: 0, visit_fee: 2000 })).toBe(607000))
  it('convertit et formate', () => {
    expect(convert(655957, 'XOF', 'EUR', { EUR: 1, XOF: 655.957 })).toBeCloseTo(1000)
    expect(convert(1, 'XOF', 'ZZZ', { XOF: 655.957 })).toBeNull()
    expect(formatMoney(150000, 'XOF', 'fr')).toBe('150\u00a0000\u00a0FCFA')
  })
})
describe('lieux', () => {
  it('ignore accents, casse et apostrophes', () => {
    expect(normalizePlace('  PATTE d’Oie ')).toBe(normalizePlace("Patte d'Oie"))
    expect(parseCity('Ouagadougou, Burkina Faso', 'fr')).toEqual({ city: 'Ouagadougou', country: 'BF' })
    expect(parseCity('Saint-Louis, centre', 'fr')).toEqual({ city: 'Saint-Louis, centre' })
  })
  it('distances', () => {
    expect(distanceKm({ lat: 12.3714, lng: -1.5197 }, { lat: 11.1771, lng: -4.2979 })).toBeCloseTo(330, -1)
    expect(boxAround({ lat: 12, lng: 0 }, 10).north).toBeCloseTo(12.09, 2)
  })
})
describe('validation', () => {
  const base = { title: 'Belle maison', description: 'Une description assez longue.', property_type: 'house', currency: 'XOF', monthly_rent: '100000', deposit: 0, advance: 0, charges: 0, agency_fee: 0, visit_fee: '10000', min_duration_months: 1, bedrooms: 1, living_rooms: 0, bathrooms: 1, surface_m2: '', furnished: false, water: 'none', electricity: 'none', road: 'dirt', courtyard: 'none', nearby: [], house_rules: '', available_from: '2026-01-01' }
  it('plafonne les frais de visite à 10 %', () => {
    expect(detailsStep.safeParse(base).success).toBe(true)
    expect(detailsStep.safeParse({ ...base, visit_fee: 10001 }).success).toBe(false)
  })
  it('normalise les téléphones', () => {
    expect(phone.parse('00226 70 11 22 33')).toBe('+22670112233')
    expect(phone.safeParse('70112233').success).toBe(false)
  })
  it('ignore un filtre de recherche invalide au lieu d’échouer', () => {
    expect(searchInput.parse({ max: 'abc', type: 'castle', city: 'Dakar', near: '1;drop', box: '1,2,3,4' })).toMatchObject({ city: 'Dakar', box: [1, 2, 3, 4], max: undefined, type: undefined, near: undefined })
  })
  it('refuse un identifiant forgé', () => expect(visitInput.safeParse({ listing: "' or 1=1", at: new Date().toISOString() }).success).toBe(false))
  it('ne redirige jamais hors du site', () => {
    expect(safeNext('/publish?id=1')).toBe('/publish?id=1')
    for (const bad of ['//evil.com', '/\\evil.com', 'https://evil.com', 'javascript:alert(1)', undefined, '/a\nb']) expect(safeNext(bad)).toBe('/')
  })
})
describe('demande d’argent', () => {
  it.each(['Envoyez la caution par Orange Money', 'Il faut payer 5000 FCFA pour réserver', 'Send the deposit before viewing', 'Transférez l’avance'])('%s', (m) => expect(looksLikePaymentRequest(m)).toBe(true))
  it.each(['Bonjour, le logement est-il disponible ?', 'Le loyer est de 150 000 FCFA', 'Rendez-vous demain à 10h'])('%s', (m) => expect(looksLikePaymentRequest(m)).toBe(false))
})
