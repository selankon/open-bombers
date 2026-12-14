import { QueryClient, useMutation, UseMutationOptions, useQuery, useQueryClient } from '@tanstack/react-query'
import api from '~src/services/api'
import { diaOfSessio } from './logic'
import { PomodoroConfig, PomodoroDia, PomodoroSessio } from './types'

export const PomodoroKeys = {
  all: ['pomodoro'],
  config: ['pomodoro', 'config'],
  dies: ['pomodoro', 'dies'],
}

type Options<TData, TVars> = Omit<UseMutationOptions<TData, Error, TVars>, 'mutationFn'>

export const usePomodoroConfig = () =>
  useQuery({
    queryKey: PomodoroKeys.config,
    queryFn: () => api.pomodoro.config(),
  })

export const useSavePomodoroConfig = (options?: Options<PomodoroConfig, Partial<PomodoroConfig>>) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (changes: Partial<PomodoroConfig>) => api.pomodoro.saveConfig(changes),
    onSuccess: (config) => queryClient.setQueryData(PomodoroKeys.config, config),
    ...options,
  })
}

// The pomodoros done, one record per day
export const usePomodoroDies = () =>
  useQuery({
    queryKey: PomodoroKeys.dies,
    queryFn: () => api.pomodoro.list(),
  })

const storeDia = (queryClient: QueryClient, dia: PomodoroDia) =>
  queryClient.setQueryData<PomodoroDia[]>(PomodoroKeys.dies, (prev) =>
    prev ? [...prev.filter((d) => d.id !== dia.id), ...(Object.keys(dia.sessions).length ? [dia] : [])] : prev
  )

/** Records a pomodoro and updates the reports (outside a component: the timer does it) */
export const recordPomodoro = async (queryClient: QueryClient, sessio: PomodoroSessio) => {
  const dia = await api.pomodoro.record(sessio)
  storeDia(queryClient, dia)
  return dia
}

export const useRemovePomodoro = (options?: Options<PomodoroDia, PomodoroSessio>) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (sessio: PomodoroSessio) => api.pomodoro.remove({ dia: diaOfSessio(sessio), id: sessio.id }),
    onSuccess: (dia) => storeDia(queryClient, dia),
    ...options,
  })
}
