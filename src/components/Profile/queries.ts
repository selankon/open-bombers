import { useMutation, UseMutationOptions, useQuery, useQueryClient } from '@tanstack/react-query'
import api from '~src/services/api'
import { PerfilState } from './types'

export const PerfilKeys = {
  perfil: ['perfil'],
}

type Options<TData, TVars> = Omit<UseMutationOptions<TData, Error, TVars>, 'mutationFn'>

// Name and picture of the active profile
export const usePerfil = () =>
  useQuery({
    queryKey: PerfilKeys.perfil,
    queryFn: () => api.perfil.get(),
  })

export const useSavePerfil = (options?: Options<PerfilState, Partial<PerfilState>>) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (changes: Partial<PerfilState>) => api.perfil.save(changes),
    onSuccess: (perfil) => queryClient.setQueryData(PerfilKeys.perfil, perfil),
    ...options,
  })
}
