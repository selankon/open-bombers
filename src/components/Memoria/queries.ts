import { useMutation, UseMutationOptions, useQuery, useQueryClient } from '@tanstack/react-query'
import api from '~src/services/api'
import { CopiaCap } from './logic'
import {
  Cliche,
  ClichesState,
  CodiDigit,
  CopiaImatges,
  FitxerEntrada,
  Llista,
  MemoriaState,
  SaveClicheParams,
  SaveDigitParams,
  SaveEntradaParams,
  SaveLlistaParams,
} from './types'

export const MemoriaKeys = {
  all: ['memoria'],
}

type Options<TData, TVars> = Omit<UseMutationOptions<TData, Error, TVars>, 'mutationFn'>

// Phonetic code and mental file
export const useMemoria = () =>
  useQuery({
    queryKey: MemoriaKeys.all,
    queryFn: () => api.memoria.get(),
  })

const withDigits = (digits: CodiDigit[]) => (prev: MemoriaState | undefined) => {
  if (!prev) return prev
  const codi = [...prev.codi]
  digits.forEach((d) => (codi[d.digit] = d))
  return { ...prev, codi }
}

const withEntrades = (entrades: FitxerEntrada[], removed?: number) => (prev: MemoriaState | undefined) => {
  if (!prev) return prev
  const fitxer = { ...prev.fitxer }
  if (removed !== undefined) delete fitxer[removed]
  entrades.forEach((e) => (fitxer[e.numero] = e))
  return { ...prev, fitxer }
}

export const useSaveDigit = (options?: Options<CodiDigit[], SaveDigitParams>) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (params: SaveDigitParams) => api.memoria.saveDigit(params),
    onSuccess: (digits) => queryClient.setQueryData<MemoriaState>(MemoriaKeys.all, withDigits(digits)),
    ...options,
  })
}

export const useResetSons = (options?: Options<CodiDigit[], void>) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => api.memoria.resetSons(),
    onSuccess: (digits) => queryClient.setQueryData<MemoriaState>(MemoriaKeys.all, withDigits(digits)),
    ...options,
  })
}

export const useSaveEntrada = (options?: Options<FitxerEntrada | null, SaveEntradaParams>) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (params: SaveEntradaParams) => api.memoria.saveEntrada(params),
    onSuccess: (entrada, { numero }) =>
      queryClient.setQueryData<MemoriaState>(MemoriaKeys.all, withEntrades(entrada ? [entrada] : [], numero)),
    ...options,
  })
}

// Fills the numbers without a word with the suggested one
export const useFillSuggeriments = (options?: Options<FitxerEntrada[], number[]>) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (numeros: number[]) => api.memoria.fillSuggeriments(numeros),
    onSuccess: (entrades) => queryClient.setQueryData<MemoriaState>(MemoriaKeys.all, withEntrades(entrades)),
    ...options,
  })
}

// Copies the pictures of the digits 0–9 to the mental file or to the phonetic code
export const useCopyImatges = (options?: Options<CopiaImatges, CopiaCap>) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (cap: CopiaCap) => api.memoria.copyImatges(cap),
    onSuccess: ({ codi, fitxer }) =>
      queryClient.setQueryData<MemoriaState>(MemoriaKeys.all, (prev) => withEntrades(fitxer)(withDigits(codi)(prev))),
    ...options,
  })
}

export const ClichesKeys = {
  all: ['memoria', 'cliches'],
}

// Clichés and their lists
export const useCliches = () =>
  useQuery({
    queryKey: ClichesKeys.all,
    queryFn: () => api.cliches.get(),
  })

const upsertIn = <T extends { id: string }>(list: T[], item: T) => [...list.filter((x) => x.id !== item.id), item]

const useClichesMutation = <TData, TVars>(
  fn: (vars: TVars) => Promise<TData>,
  update: (prev: ClichesState, data: TData, vars: TVars) => ClichesState,
  options?: Options<TData, TVars>
) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: (data, vars) =>
      queryClient.setQueryData<ClichesState>(ClichesKeys.all, (prev) => (prev ? update(prev, data, vars) : prev)),
    ...options,
  })
}

export const useSaveLlista = (options?: Options<Llista, SaveLlistaParams>) =>
  useClichesMutation(
    (p: SaveLlistaParams) => api.cliches.saveLlista(p),
    (prev, llista) => ({ ...prev, llistes: upsertIn(prev.llistes, llista) }),
    options
  )

type RemoveLlistaParams = { id: string; withItems: boolean }

export const useRemoveLlista = (options?: Options<string, RemoveLlistaParams>) =>
  useClichesMutation(
    (p: RemoveLlistaParams) => api.cliches.removeLlista(p),
    (prev, id, { withItems }) => {
      const keep = <T extends { llista_id: string | null }>(items: T[]) =>
        withItems
          ? items.filter((i) => i.llista_id !== id)
          : items.map((i) => (i.llista_id === id ? { ...i, llista_id: null } : i))
      return {
        llistes: prev.llistes.filter((l) => l.id !== id),
        cliches: keep(prev.cliches),
      }
    },
    options
  )

export const useSaveCliche = (options?: Options<Cliche, SaveClicheParams>) =>
  useClichesMutation(
    (p: SaveClicheParams) => api.cliches.saveCliche(p),
    (prev, cliche) => ({ ...prev, cliches: upsertIn(prev.cliches, cliche) }),
    options
  )

export const useRemoveCliche = (options?: Options<string, string>) =>
  useClichesMutation(
    (id: string) => api.cliches.removeCliche(id),
    (prev, id) => ({ ...prev, cliches: prev.cliches.filter((c) => c.id !== id) }),
    options
  )
