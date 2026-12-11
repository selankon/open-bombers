import { DayString } from '~utils/dates'

// A free note, or a task you can tick off
export type NotaTipus = 'nota' | 'tasca'

export interface Nota {
  id: string
  tipus: NotaTipus
  titol: string
  text: string
  // Temes it is about (ids of the structure), maybe none
  temes: string[]
  // Tasks only: done, and when
  fet: boolean
  fet_el: string | null
  // Tasks only: optional due day
  data: DayString | null
  // Kept at the top of the list
  fixada: boolean
  creat: string
  modificat: string
}

export interface SaveNotaParams {
  // Without id, a new one
  id?: string
  tipus: NotaTipus
  titol: string
  text: string
  temes: string[]
  data: DayString | null
  fixada: boolean
}

export interface SetFetParams {
  id: string
  fet: boolean
}
