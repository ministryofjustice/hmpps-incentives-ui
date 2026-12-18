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
    const user = await this.manageUsersApiClient.getUser(token)

    const userCaseload =
      activeCaseload !== undefined && caseloads !== undefined
        ? { activeCaseload, caseloads }
        : await this.manageUsersApiClient.getUserCaseLoads(token)

    return {
      ...user,
      displayName: convertToTitleCase(user.name),
      ...userCaseload,
    }
  }
}
