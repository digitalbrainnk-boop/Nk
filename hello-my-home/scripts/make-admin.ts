/** npm run make-admin -- moi@exemple.com [admin|moderator|user] — le compte doit s'être déjà connecté une fois. */
import { createClient } from '@supabase/supabase-js'
import type { Database } from '../src/lib/database.types'

const [email, role = 'admin'] = process.argv.slice(2)
if (!email || !['admin', 'moderator', 'user'].includes(role)) {
  console.error('Usage : npm run make-admin -- moi@exemple.com [admin|moderator|user]')
  process.exit(1)
}
const db = createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } })
for (let page = 1; ; page++) {
  const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 })
  if (error) throw error
  const user = data.users.find((u) => u.email?.toLowerCase() === email.toLowerCase())
  if (user) {
    const r = await db.from('profiles').update({ role: role as 'admin' | 'moderator' | 'user' }).eq('id', user.id)
    if (r.error) throw r.error
    await db.from('audit_logs').insert({ action: 'user.role_changed', entity_type: 'user', entity_id: user.id, metadata: { role, via: 'script' } })
    console.log(`✓ ${email} est maintenant ${role}`)
    break
  }
  if (data.users.length < 1000) {
    console.error(`Aucun compte pour ${email}. Connectez-vous une première fois sur le site, puis relancez.`)
    process.exit(1)
  }
}
