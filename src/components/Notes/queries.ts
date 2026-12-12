import { useMutation, UseMutationOptions, useQuery, useQueryClient } from '@tanstack/react-query'
import api from '~src/services/api'
import { CreateNotaParams, Nota, NotaInfoParams, SaveNotaParams, SavePaginesParams, SetFetParams } from './types'

export const NotesKeys = {
  all: ['notes'],
}

type Options<TData, TVars> = Omit<UseMutationOptions<TData, Error, TVars>, 'mutationFn'>

// Every note and task
export const useNotes = () =>
  useQuery({
    queryKey: NotesKeys.all,
    queryFn: () => api.notes.list(),
  })

const useNotesMutation = <TData, TVars>(
  fn: (vars: TVars) => Promise<TData>,
  update: (prev: Nota[], data: TData) => Nota[],
  options?: Options<TData, TVars>
) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: (data) => queryClient.setQueryData<Nota[]>(NotesKeys.all, (prev) => (prev ? update(prev, data) : prev)),
    ...options,
  })
}

const upsert = (prev: Nota[], nota: Nota) => [...prev.filter((n) => n.id !== nota.id), nota]

export const useSaveNota = (options?: Options<Nota, SaveNotaParams>) =>
  useNotesMutation((p: SaveNotaParams) => api.notes.save(p), upsert, options)

export const useSetFet = (options?: Options<Nota, SetFetParams>) =>
  useNotesMutation((p: SetFetParams) => api.notes.setFet(p), upsert, options)

export const useRemoveNota = (options?: Options<string, string>) =>
  useNotesMutation(
    (id: string) => api.notes.remove(id),
    (prev, id) => prev.filter((n) => n.id !== id),
    options
  )

export const useRemoveFetes = (options?: Options<string[], void>) =>
  useNotesMutation(
    () => api.notes.removeFetes(),
    (prev, ids) => prev.filter((n) => !ids.includes(n.id)),
    options
  )

// One note, from the list
export const useNota = (id: string) =>
  useQuery({
    queryKey: NotesKeys.all,
    queryFn: () => api.notes.list(),
    select: (list) => list.find((n) => n.id === id) ?? null,
  })

export const useCreateNota = (options?: Options<Nota, CreateNotaParams>) =>
  useNotesMutation((p: CreateNotaParams) => api.notes.create(p), upsert, options)

export const useSaveNotaInfo = (options?: Options<Nota, NotaInfoParams>) =>
  useNotesMutation((p: NotaInfoParams) => api.notes.saveInfo(p), upsert, options)

export const useSavePagines = (options?: Options<Nota, SavePaginesParams>) =>
  useNotesMutation((p: SavePaginesParams) => api.notes.savePagines(p), upsert, options)
