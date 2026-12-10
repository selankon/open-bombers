import { useMutation, UseMutationOptions, useQuery, useQueryClient } from '@tanstack/react-query'
import api from '~src/services/api'
import { NewProfileParams, profiles, ProfileSummary } from '~src/services/profiles'
import { PerfilState } from './types'

export const PerfilKeys = {
  perfil: ['perfil'],
  list: ['perfils', 'list'],
  suggestedPalette: ['perfils', 'palette'],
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
    onSuccess: (perfil) => {
      queryClient.setQueryData(PerfilKeys.perfil, perfil)
      queryClient.setQueryData<ProfileSummary[]>(PerfilKeys.list, (prev) =>
        prev?.map((p) => (p.actiu ? { ...p, perfil } : p))
      )
    },
    ...options,
  })
}

// Every profile of this device
export const useProfiles = () =>
  useQuery({
    queryKey: PerfilKeys.list,
    queryFn: () => profiles.list(),
  })

export const useSuggestedPalette = () =>
  useQuery({
    queryKey: PerfilKeys.suggestedPalette,
    queryFn: () => profiles.suggestedPalette(),
  })

export const useCreateProfile = (options?: Options<string, NewProfileParams>) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (params: NewProfileParams) => profiles.create(params),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['perfils'] }),
    ...options,
  })
}

export const useRemoveProfile = (options?: Options<string, string>) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => profiles.remove(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['perfils'] }),
    ...options,
  })
}
