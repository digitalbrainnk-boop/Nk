import { normalizePlace } from './places'

// Miroir de private.looks_like_payment_request() (supabase/migrations). Ici on avertit pendant la
// frappe ; c'est la base qui fait foi. tests/db/security.test.ts vérifie que les deux restent d'accord.
const PATTERNS = [
  /\b(orange|moov|mobile|airtel|mtn|coris) money\b/,
  /\b(wave|western union|moneygram|paypal|bitcoin|crypto|mandat cash|pcs|transcash|neosurf)\b/,
  /\b(envoie|envoies|envoyer|envoyez|verse|verser|versez|paye|payer|payez|transfere|transferer|transferez|depose|deposer|deposez|regler|reglez|avance|avancer|avancez)\b.{0,60}\b(argent|caution|avance|acompte|fcfa|cfa|xof|euros?|dollars?|usd|frais|loyer|sous|somme|montant|reservation)\b/,
  /\b(send|pay|transfer|wire|deposit)\b.{0,60}\b(money|deposit|advance|fees?|euros?|dollars?|usd|cfa|rent|amount|reservation)\b/,
  /\b(caution|avance|acompte|frais|deposit|fee)\b.{0,40}\b(avant|before)\b.{0,20}\b(visite|visiter|visit|viewing)\b/,
]
export function looksLikePaymentRequest(text: string) {
  const t = normalizePlace(text)
  return PATTERNS.some((p) => p.test(t))
}
