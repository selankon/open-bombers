import { QueryClient, useMutation, UseMutationOptions, useQuery, useQueryClient } from '@tanstack/react-query'
import api from '~src/services/api'
import { ResumExamens } from '~src/services/tests/examens'
import { Compte } from '~src/services/tests/types'
import {
  Abast,
  Correspondencia,
  CsvImportResult,
  Intent,
  PreguntaDesada,
  ProveidorId,
  RespondreParams,
  SavePreguntaParams,
  TestsConfig,
  TestSetup,
} from './types'

export const TestsKeys = {
  all: ['tests'],
  config: ['tests', 'config'],
  comptes: ['tests', 'comptes'],
  intents: ['tests', 'intents'],
  propies: ['tests', 'propies'],
  disponibles: ['tests', 'disponibles'],
  preguntes: (id: string) => ['tests', 'preguntes', id],
  arbre: (p: ProveidorId) => ['tests', 'arbre', p],
  errors: ['tests', 'errors'],
  desades: ['tests', 'desades'],
  examens: ['tests', 'examens'],
}

type Options<TData, TVars> = Omit<UseMutationOptions<TData, Error, TVars>, 'mutationFn'>

/**
 * The hook's own options plus the caller's: both onSuccess run (the hook's cache update first), so a caller's
 * onSuccess never skips the cache update
 */
const withOwn = <TData, TVars>(
  own: UseMutationOptions<TData, Error, TVars>,
  options?: Options<TData, TVars>
): UseMutationOptions<TData, Error, TVars> => ({
  ...options,
  ...own,
  onSuccess: async (data, vars, ctx) => {
    await own.onSuccess?.(data, vars, ctx)
    return options?.onSuccess?.(data, vars, ctx)
  },
})

export const useTestsConfig = () =>
  useQuery({
    queryKey: TestsKeys.config,
    queryFn: () => api.tests.config(),
  })

export const useSaveTestsConfig = (options?: Options<TestsConfig, Partial<TestsConfig>>) => {
  const queryClient = useQueryClient()
  return useMutation(
    withOwn(
      {
        mutationFn: (changes: Partial<TestsConfig>) => api.tests.saveConfig(changes),
        onSuccess: (config) => {
          queryClient.setQueryData(TestsKeys.config, config)
          // Turning a provider on or off changes what a test can use
          queryClient.invalidateQueries({ queryKey: TestsKeys.disponibles })
        },
      },
      options
    )
  )
}

// Sessions of the providers connected on this device
export const useComptes = () =>
  useQuery({
    queryKey: TestsKeys.comptes,
    queryFn: () => api.tests.comptes(),
  })

/**
 * Whether the tests of the paquet can be done here: a question provider is connected on this device (then there is
 * no need to add temes to another app or to write the % down)
 */
export const useTestsAqui = () => {
  const { data } = useComptes()
  return !!data && Object.keys(data).length > 0
}

// Questions each provider has for a scope. Fresh every time: the providers' banks change outside the app.
export const useDisponibles = (abast: Abast, proveidors?: ProveidorId[]) =>
  useQuery({
    queryKey: [...TestsKeys.disponibles, abast, proveidors ?? null],
    queryFn: () => api.tests.disponibles({ abast, proveidors }),
    staleTime: 0,
    placeholderData: (prev) => prev,
  })

// Every test, finished or not
export const useIntents = () =>
  useQuery({
    queryKey: TestsKeys.intents,
    queryFn: () => api.tests.intents(),
  })

export const useIntent = (id: string) =>
  useQuery({
    queryKey: TestsKeys.intents,
    queryFn: () => api.tests.intents(),
    select: (list) => list.find((i) => i.id === id) ?? null,
  })

// The questions of a test (they never change once the test is created)
export const usePreguntesOf = (intent: Intent | null | undefined) =>
  useQuery({
    queryKey: TestsKeys.preguntes(intent?.id ?? ''),
    queryFn: () => api.tests.preguntesOf(intent as Intent),
    enabled: !!intent,
  })

const storeIntent = (queryClient: QueryClient, intent: Intent) => {
  queryClient.setQueryData<Intent[]>(TestsKeys.intents, (prev) =>
    prev ? [...prev.filter((i) => i.id !== intent.id), intent] : prev
  )
  // The errors to review come from the answers
  if (intent.fi) queryClient.invalidateQueries({ queryKey: TestsKeys.errors })
}

const useIntentMutation = <TVars>(fn: (vars: TVars) => Promise<Intent>, options?: Options<Intent, TVars>) => {
  const queryClient = useQueryClient()
  return useMutation(
    withOwn(
      {
        mutationFn: fn,
        onSuccess: (intent) => storeIntent(queryClient, intent),
      },
      options
    )
  )
}

export const useCrearTest = (options?: Options<Intent, TestSetup>) => {
  const queryClient = useQueryClient()
  return useMutation(
    withOwn(
      {
        mutationFn: (setup: TestSetup) => api.tests.crear(setup),
        onSuccess: (intent, setup) => {
          storeIntent(queryClient, intent)
          queryClient.setQueryData<TestsConfig>(TestsKeys.config, (prev) =>
            prev ? { ...prev, ultima_config: setup } : prev
          )
        },
      },
      options
    )
  )
}

export const useRespondre = (options?: Options<Intent, RespondreParams>) =>
  useIntentMutation((p: RespondreParams) => api.tests.respondre(p), options)

export const useMoure = (options?: Options<Intent, { id: string; index: number; ms: number; desde: number }>) =>
  useIntentMutation((p: { id: string; index: number; ms: number; desde: number }) => api.tests.moure(p), options)

/** Sends the results waiting on this device and puts the changed tests in the cache */
export const enviaPendents = async (queryClient: QueryClient) => {
  const changed = await api.tests.enviaPendents()
  changed.forEach((intent) => storeIntent(queryClient, intent))
  return changed
}

export const useAcabar = (options?: Options<Intent, string>) => {
  const queryClient = useQueryClient()
  return useMutation(
    withOwn(
      {
        mutationFn: (id: string) => api.tests.acabar(id),
        onSuccess: (intent) => {
          storeIntent(queryClient, intent)
          if (intent.enviament) enviaPendents(queryClient).catch(() => undefined)
        },
      },
      options
    )
  )
}

export const useReenvia = (options?: Options<Intent, string>) => {
  const queryClient = useQueryClient()
  return useMutation(
    withOwn(
      {
        mutationFn: (id: string) => api.tests.reenvia(id),
        onSuccess: (intent) => {
          storeIntent(queryClient, intent)
          enviaPendents(queryClient).catch(() => undefined)
        },
      },
      options
    )
  )
}

// ---------- Providers ----------

type ConnectaParams = { proveidor: ProveidorId; email?: string; password?: string; token?: string; enviar: boolean }

// Connecting or disconnecting changes the sessions, the settings and what every test can use
const refreshAfterSession = (queryClient: QueryClient) =>
  Promise.all([
    queryClient.invalidateQueries({ queryKey: TestsKeys.comptes }),
    queryClient.invalidateQueries({ queryKey: TestsKeys.config }),
    queryClient.invalidateQueries({ queryKey: TestsKeys.disponibles }),
    queryClient.invalidateQueries({ queryKey: ['tests', 'arbre'] }),
  ])

export const useConnecta = (options?: Options<Compte, ConnectaParams>) => {
  const queryClient = useQueryClient()
  return useMutation(
    withOwn(
      {
        mutationFn: (p: ConnectaParams) => api.tests.connecta(p),
        onSuccess: () => refreshAfterSession(queryClient),
      },
      options
    )
  )
}

export const useDesconnecta = (options?: Options<ProveidorId, { proveidor: ProveidorId; arreu: boolean }>) => {
  const queryClient = useQueryClient()
  return useMutation(
    withOwn(
      {
        mutationFn: (p: { proveidor: ProveidorId; arreu: boolean }) => api.tests.desconnecta(p),
        onSuccess: () => refreshAfterSession(queryClient),
      },
      options
    )
  )
}

// Tree of a provider and its mapping to our syllabus
export const useArbre = (proveidor: ProveidorId, enabled = true) =>
  useQuery({
    queryKey: TestsKeys.arbre(proveidor),
    queryFn: () => api.tests.arbre(proveidor),
    enabled,
    staleTime: 0,
  })

type CorrespondenciaParams = { proveidor: ProveidorId; nodeId: string; value: Correspondencia | null | 'auto' }

export const useSaveCorrespondencia = (options?: Options<TestsConfig, CorrespondenciaParams>) => {
  const queryClient = useQueryClient()
  return useMutation(
    withOwn(
      {
        mutationFn: (p: CorrespondenciaParams) => api.tests.saveCorrespondencia(p),
        onSuccess: (config, p) => {
          queryClient.setQueryData(TestsKeys.config, config)
          queryClient.invalidateQueries({ queryKey: TestsKeys.arbre(p.proveidor) })
          queryClient.invalidateQueries({ queryKey: TestsKeys.disponibles })
        },
      },
      options
    )
  )
}

export const useRemoveIntent = (options?: Options<string, string>) => {
  const queryClient = useQueryClient()
  return useMutation(
    withOwn(
      {
        mutationFn: (id: string) => api.tests.removeIntent(id),
        onSuccess: (id) => {
          queryClient.setQueryData<Intent[]>(TestsKeys.intents, (prev) => prev?.filter((i) => i.id !== id))
          queryClient.invalidateQueries({ queryKey: TestsKeys.errors })
        },
      },
      options
    )
  )
}

// The user's own questions
export const usePropies = () =>
  useQuery({
    queryKey: TestsKeys.propies,
    queryFn: () => api.tests.propies(),
  })

const usePropiesMutation = <TData, TVars>(
  fn: (vars: TVars) => Promise<TData>,
  update: (prev: PreguntaDesada[], data: TData) => PreguntaDesada[] | undefined,
  options?: Options<TData, TVars>
) => {
  const queryClient = useQueryClient()
  return useMutation(
    withOwn(
      {
        mutationFn: fn,
        onSuccess: (data) => {
          queryClient.setQueryData<PreguntaDesada[]>(TestsKeys.propies, (prev) => (prev ? update(prev, data) : prev))
          queryClient.invalidateQueries({ queryKey: TestsKeys.disponibles })
        },
      },
      options
    )
  )
}

export const useSavePropia = (options?: Options<PreguntaDesada, SavePreguntaParams>) =>
  usePropiesMutation(
    (p: SavePreguntaParams) => api.tests.savePropia(p),
    (prev, q) => [...prev.filter((x) => x.id !== q.id), q],
    options
  )

export const useRemovePropia = (options?: Options<string, string>) =>
  usePropiesMutation(
    (id: string) => api.tests.removePropia(id),
    (prev, id) => prev.filter((x) => x.id !== id),
    options
  )

// Imports many questions: the list is read again afterwards
export const useImportCsv = (options?: Options<CsvImportResult, string>) =>
  usePropiesMutation(
    (text: string) => api.tests.importCsv(text),
    () => undefined,
    options
  )

// ---------- «Exàmens anteriors» ----------

export const useExamens = () =>
  useQuery({
    queryKey: TestsKeys.examens,
    queryFn: () => api.tests.examens(),
  })

// Importing or forgetting the bank changes the provider's tree, its mapping and whether it is on
const useExamensMutation = <TData, TVars>(fn: (vars: TVars) => Promise<TData>, options?: Options<TData, TVars>) => {
  const queryClient = useQueryClient()
  return useMutation(
    withOwn(
      {
        mutationFn: fn,
        onSuccess: () =>
          Promise.all([
            queryClient.invalidateQueries({ queryKey: TestsKeys.examens }),
            queryClient.invalidateQueries({ queryKey: TestsKeys.config }),
            queryClient.invalidateQueries({ queryKey: TestsKeys.disponibles }),
            queryClient.invalidateQueries({ queryKey: TestsKeys.arbre('examens') }),
          ]),
      },
      options
    )
  )
}

export const useImportaExamens = (options?: Options<ResumExamens & { descartades: number }, string>) =>
  useExamensMutation((text: string) => api.tests.importaExamens(text), options)

export const useEsborraExamens = (options?: Options<null, void>) =>
  useExamensMutation(() => api.tests.esborraExamens(), options)

// ---------- Errors and saved questions ----------

export const useErrors = () =>
  useQuery({
    queryKey: TestsKeys.errors,
    queryFn: () => api.tests.errors(),
  })

export const useDesades = () =>
  useQuery({
    queryKey: TestsKeys.desades,
    queryFn: () => api.tests.desades(),
  })

export const useDesar = (options?: Options<PreguntaDesada, { id: string; valor: boolean }>) => {
  const queryClient = useQueryClient()
  return useMutation(
    withOwn(
      {
        mutationFn: (p: { id: string; valor: boolean }) => api.tests.desar(p),
        onSuccess: (pregunta) => {
          // The question shows in the tests that have it and in the saved list
          queryClient.setQueriesData<PreguntaDesada[]>({ queryKey: ['tests', 'preguntes'] }, (prev) =>
            prev?.map((q) => (q.id === pregunta.id ? pregunta : q))
          )
          queryClient.invalidateQueries({ queryKey: TestsKeys.desades })
          queryClient.invalidateQueries({ queryKey: TestsKeys.errors })
        },
      },
      options
    )
  )
}

export const useAvisarError = (options?: Options<string, { id: string; comentari: string }>) =>
  useMutation(withOwn({ mutationFn: (p: { id: string; comentari: string }) => api.tests.avisarError(p) }, options))
