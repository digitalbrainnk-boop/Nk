import type { Costs } from './money'

/** Prix et lieu figés par request_visit() au moment de la demande. */
export type Snapshot = Costs & { title: string; city: string; neighborhood: string; currency: string; total_move_in: number }
export const STATUS_STYLE = { pending: 'bg-sun-pale', confirmed: 'bg-leaf text-white', completed: 'bg-leaf-pale', cancelled: 'bg-paper text-soft' }
