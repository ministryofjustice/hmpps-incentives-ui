import { convertToTitleCase } from '../utils/utils'
import ManageUsersApiClient, { type Caseload, type User, type UserCaseload } from '../data/manageUsersApiClient'

export interface UserDetails extends User, UserCaseload {
  displayName: string
}

export default class UserService {
  constructor(private readonly manageUsersApiClient: ManageUsersApiClient) {}

  async getUser(
    token: string,
    activeCaseload: Caseload | undefined = undefined,
    caseloads: Caseload[] | undefined = undefined,
  ): Promise<UserDetails> {
    return this.manageUsersApiClient.getUser(token).then(user => {
      if (!activeCaseload || !caseloads) {
        return this.manageUsersApiClient.getUserCaseLoads(token).then(uc => {
          return {
            ...user,
            displayName: convertToTitleCase(user.name),
            caseloads: uc.caseloads,
            activeCaseload: uc.activeCaseload,
          }
        })
      }
      return {
        ...user,
        displayName: convertToTitleCase(user.name),
        caseloads,
        activeCaseload,
      }
    })
  }
}
