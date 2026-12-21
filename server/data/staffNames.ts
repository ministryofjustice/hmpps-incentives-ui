import { convertToTitleCase } from '../utils/utils'
import { SYSTEM_USERS } from './constants'
import type ManageUsersApiClient from './manageUsersApiClient'

/** Display name for internal system usernames, which are not real users */
const systemUserName = 'System'

/** How long a staff member’s name is remembered for */
const cacheMilliseconds = 60 * 60 * 1000
/** Most staff names remembered at once; the oldest is forgotten first */
const cacheMaxSize = 10_000

/**
 * Staff display names by username, shared across requests to avoid looking up the same people on every page.
 * Users that are not found are remembered as null.
 */
const cache = new Map<string, { name: string | null; expires: number }>()

/** Forget all remembered staff names; for use in tests */
export function clearStaffNameCache(): void {
  cache.clear()
}

async function lookupStaffName(
  manageUsersApiClient: ManageUsersApiClient,
  systemToken: string,
  username: string,
): Promise<string | null> {
  const now = Date.now()
  const cached = cache.get(username)
  if (cached && cached.expires > now) {
    return cached.name
  }

  const user = await manageUsersApiClient.getUserByUsername(systemToken, username)
  const name = convertToTitleCase(user?.name) || null

  // Map keeps insertion order, so remove any expired entry for this user first to move it to the end (newest);
  // then if full, make room by forgetting the first (oldest) entry
  cache.delete(username)
  if (cache.size >= cacheMaxSize) {
    cache.delete(cache.keys().next().value)
  }
  cache.set(username, { name, expires: now + cacheMilliseconds })
  return name
}

/**
 * Looks up staff display names from Manage Users
 * @returns map of username to display name; usernames that could not be found or looked up are missing
 */
export async function getStaffNames(
  manageUsersApiClient: ManageUsersApiClient,
  systemToken: string,
  usernames: string[],
): Promise<Map<string, string>> {
  const staffNames = new Map<string, string>()
  const uniqueUsernames = Array.from(new Set(usernames.filter(Boolean)))
  await Promise.allSettled(
    uniqueUsernames.map(async username => {
      const name = SYSTEM_USERS.includes(username)
        ? systemUserName
        : await lookupStaffName(manageUsersApiClient, systemToken, username)
      if (name) {
        staffNames.set(username, name)
      }
    }),
  )
  return staffNames
}
