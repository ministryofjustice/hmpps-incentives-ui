import logger from '../../logger'
import { outsidePrisonId, transferPrisonId } from './constants'
import type { PrisonRegisterApi } from './prisonRegisterApi'

/** Names for places that are not prisons, so are not in Prison Register */
const otherNames: ReadonlyArray<[string, string]> = [
  [transferPrisonId, 'Transfer'],
  [outsidePrisonId, 'Outside'],
]

/** How long prison names are remembered for */
const cacheMilliseconds = 60 * 60 * 1000
/** How long to wait before trying again if names could not be looked up. Until then the names already held are used */
const retryMilliseconds = 60 * 1000

type PrisonNames = ReadonlyMap<string, string>

/** Prison names by prison ID, shared across requests as they rarely change */
let cache: { names: PrisonNames; expires: number } | undefined
/** Look up in progress, so that requests arriving together share it */
let lookup: Promise<PrisonNames> | undefined

/** Forget all remembered prison names; for use in tests */
export function clearPrisonNameCache(): void {
  cache = undefined
  lookup = undefined
}

async function lookupPrisonNames(prisonRegisterApi: PrisonRegisterApi): Promise<PrisonNames> {
  try {
    const prisons = await prisonRegisterApi.getPrisonNames()
    const names = new Map([
      ...otherNames,
      ...prisons.map(({ prisonId, prisonName }): [string, string] => [prisonId, prisonName]),
    ])
    cache = { names, expires: Date.now() + cacheMilliseconds }
    return names
  } catch (error) {
    logger.error('Could not look up prison names in Prison Register', error)
    // Remembered even if there are no prison names yet, so that requests do not each wait for Prison Register to time out
    const names = cache?.names ?? new Map(otherNames)
    cache = { names, expires: Date.now() + retryMilliseconds }
    return names
  }
}

/**
 * Looks up the names of all prisons from Prison Register
 * @returns map of prison ID to name; has no prisons if names could not be looked up and none are remembered
 */
export async function getPrisonNames(prisonRegisterApi: PrisonRegisterApi): Promise<PrisonNames> {
  if (cache && cache.expires > Date.now()) {
    return cache.names
  }

  lookup ??= lookupPrisonNames(prisonRegisterApi).finally(() => {
    lookup = undefined
  })
  return lookup
}
