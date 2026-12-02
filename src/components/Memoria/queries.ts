import { useMutation, UseMutationOptions, useQuery, useQueryClient } from '@tanstack/react-query'
import api from '~src/services/api'
import { CodiDigit, FitxerEntrada, MemoriaState, SaveDigitParams, SaveEntradaParams } from './types'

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
