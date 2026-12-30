import { convertToTitleCase } from '../utils/utils'
import { SYSTEM_USERS } from './constants'
import type ManageUsersApiClient from './manageUsersApiClient'
import type { PrisonUser } from './manageUsersApiClient'

/** Display name for internal system usernames, which are not real users */
const systemUserName = 'System'

/** How long a staff member’s name is remembered for */
const cacheMilliseconds = 60 * 60 * 1000
/** Most staff names remembered at once; the oldest is forgotten first */
const cacheMaxSize = 10_000

/**
 * Staff display names by username, shared across requests to avoid looking up the same people on every page.
 * Usernames that do not belong to prison staff are remembered as null.
 */
const cache = new Map<string, { name: string | null; expires: number }>()

/** Forget all remembered staff names; for use in tests */
export function clearStaffNameCache(): void {
  cache.clear()
}

function rememberStaffName(username: string, name: string | null): void {
  // Map keeps insertion order, so remove any expired entry for this user first to move it to the end (newest);
  // then if full, make room by forgetting the first (oldest) entry
  cache.delete(username)
  if (cache.size >= cacheMaxSize) {
    cache.delete(cache.keys().next().value)
  }
  cache.set(username, { name, expires: Date.now() + cacheMilliseconds })
}

/**
 * Looks up prison staff display names from Manage Users
 * @returns map of username to display name; usernames that could not be found or looked up are missing
 */
export async function getStaffNames(
  manageUsersApiClient: ManageUsersApiClient,
  systemToken: string,
  usernames: string[],
): Promise<Map<string, string>> {
  const staffNames = new Map<string, string>()
  const usernamesToLookUp: string[] = []

  new Set(usernames.filter(Boolean)).forEach(username => {
    const cached = cache.get(username)
    if (SYSTEM_USERS.includes(username)) {
      staffNames.set(username, systemUserName)
    } else if (!cached || cached.expires <= Date.now()) {
      usernamesToLookUp.push(username)
    } else if (cached.name) {
      staffNames.set(username, cached.name)
    }
  })

  if (usernamesToLookUp.length) {
    let prisonUsers: Record<string, PrisonUser>
    try {
      prisonUsers = await manageUsersApiClient.getPrisonUsersByUsernames(
        systemToken,
        usernamesToLookUp.map(username => username.toUpperCase()),
      )
    } catch {
      // The page is still useful without staff names, and the API client has already logged the error.
      // Nothing is remembered, so the next page view tries again.
      return staffNames
    }
    usernamesToLookUp.forEach(username => {
      const user = prisonUsers[username.toUpperCase()] // NOMIS usernames are always in capitals
      const name = user ? convertToTitleCase(`${user.firstName} ${user.lastName}`) : null
      rememberStaffName(username, name)
      if (name) {
        staffNames.set(username, name)
      }
    })
  }

  return staffNames
}
