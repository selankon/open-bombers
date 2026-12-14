import { localProvider } from './providers/local'
import { ProveidorId, TestProvider } from './types'

/**
 * Every test provider the app knows, in the order the UI lists them. A new provider only has to be added here.
 */
export const PROVEIDORS: TestProvider[] = [localProvider]

export const proveidorById = (id: ProveidorId) => PROVEIDORS.find((p) => p.id === id) ?? null
