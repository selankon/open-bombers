import { examensProvider } from './providers/examens'
import { localProvider } from './providers/local'
import { optimProvider } from './providers/optim'
import { ProveidorId, TestProvider } from './types'

/**
 * Every test provider the app knows, in the order the UI lists them. A new provider only has to be added here.
 */
export const PROVEIDORS: TestProvider[] = [optimProvider, examensProvider, localProvider]

export const proveidorById = (id: ProveidorId) => PROVEIDORS.find((p) => p.id === id) ?? null
