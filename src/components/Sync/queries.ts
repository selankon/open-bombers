import { useMutation, UseMutationOptions, useQuery, useQueryClient } from '@tanstack/react-query'
import api from '~src/services/api'
import { PublicacioState } from './types'

export const PublicacioKeys = {
  state: ['publicacio'],
}

// Published calendar: on/off, link, hide names
export const usePublicacio = () =>
  useQuery({
    queryKey: PublicacioKeys.state,
    queryFn: () => api.publicacio.get(),
  })

export const useSavePublicacio = (
  options?: Omit<UseMutationOptions<PublicacioState, Error, Partial<PublicacioState>>, 'mutationFn'>
) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (state: Partial<PublicacioState>) => api.publicacio.save(state),
    onSuccess: (state) => {
      queryClient.setQueryData(PublicacioKeys.state, state)
    },
    ...options,
  })
}
