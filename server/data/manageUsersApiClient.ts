import { RestClient, asUser } from '@ministryofjustice/hmpps-rest-client'

import logger from '../../logger'
import config from '../config'

export interface User {
  username: string
  name?: string
  active?: boolean
  authSource?: string
  uuid?: string
  userId?: string
  staffId?: number // deprecated, use userId
  activeCaseLoadId?: string // deprecated, use user roles api
}

/** Prison staff account, held in NOMIS */
export interface PrisonUser {
  username: string
  firstName: string
  lastName: string
}

export interface Caseload {
  id: string
  name: string
}

export interface UserCaseload {
  activeCaseload: Caseload
  caseloads: Array<Caseload>
}

export default class ManageUsersApiClient extends RestClient {
  constructor() {
    super('Manage Users Api Client', config.apis.manageUsersApi, logger)
  }

  getUser(token: string): Promise<User> {
    return this.get<User>({ path: '/users/me' }, asUser(token))
  }

  /**
   * Look up prison staff by username, e.g. the members of staff who recorded incentive levels.
   * Only prison accounts are searched, so a matching username in another directory is never returned.
   * Usernames that do not exist are missing from the result; if the lookup itself fails, this throws.
   *
   * Requires role ROLE_STAFF_SEARCH
   * @returns prison users by username
   */
  getPrisonUsersByUsernames(systemToken: string, usernames: string[]): Promise<Record<string, PrisonUser>> {
    return this.post<Record<string, PrisonUser>>(
      // this only reads, so it is safe to try again after a brief fault; POST requests are not retried by default
      { path: '/prisonusers/find-by-usernames', data: usernames, retry: true },
      asUser(systemToken),
    )
  }

  getUserCaseLoads(token: string): Promise<UserCaseload> {
    return this.get<UserCaseload>({ path: '/users/me/caseloads' }, asUser(token)).then(userCaseload => {
      return {
        activeCaseload: userCaseload.activeCaseload,
        caseloads: userCaseload.caseloads,
      }
    })
  }
}
