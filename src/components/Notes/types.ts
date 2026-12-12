import { Pagines } from '~components/Anotacions/types'
import { DayString } from '~utils/dates'

// A free note, or a task you can tick off
export type NotaTipus = 'nota' | 'tasca'

export interface Nota {
  id: string
  tipus: NotaTipus
  titol: string
  // Tasks: details. Notes write on their sheets instead.
  text: string
  // Notes: what is drawn, written and pasted on their sheets (same layer as the PDF annotations)
  pagines: Pagines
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

export interface NotaInfoParams {
  id: string
  titol: string
  temes: string[]
  fixada: boolean
}

export interface SavePaginesParams {
  id: string
  pagines: Pagines
}

// The first save of a new note (it isn't stored until there is something to keep)
export interface CreateNotaParams {
  id: string
  titol: string
  temes: string[]
  fixada: boolean
  pagines: Pagines
}
