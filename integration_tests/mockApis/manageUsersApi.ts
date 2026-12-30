import type { PrisonUser } from '../../server/data/manageUsersApiClient'
import { stubFor } from './wiremock'

const stubUser = (name: string = 'john smith') =>
  stubFor({
    request: {
      method: 'GET',
      urlPath: '/manage-users-api/users/me',
    },
    response: {
      status: 200,
      headers: {
        'Content-Type': 'application/json;charset=UTF-8',
      },
      jsonBody: {
        staffId: 231232,
        username: 'USER1',
        active: true,
        name,
      },
    },
  })

const stubGetPrisonUsersByUsernames = (users: PrisonUser[]) =>
  stubFor({
    request: {
      method: 'POST',
      urlPath: '/manage-users-api/prisonusers/find-by-usernames',
    },
    response: {
      status: 200,
      headers: {
        'Content-Type': 'application/json;charset=UTF-8',
      },
      jsonBody: Object.fromEntries(users.map(user => [user.username, user])),
    },
  })

const stubGetUserCaseloads = () =>
  stubFor({
    request: {
      method: 'GET',
      urlPath: '/manage-users-api/users/me/caseloads',
    },
    response: {
      status: 200,
      headers: {
        'Content-Type': 'application/json;charset=UTF-8',
      },
      jsonBody: {
        activeCaseload: {
          id: 'MDI',
          name: 'Moorland (HMP & YOI)',
        },
        caseloads: [
          {
            id: 'MDI',
            name: 'Moorland (HMP & YOI)',
          },
        ],
      },
    },
  })

const ping = () =>
  stubFor({
    request: {
      method: 'GET',
      urlPath: '/manage-users-api/health/ping',
    },
    response: {
      status: 200,
    },
  })

export default {
  stubManageUser: stubUser,
  stubManageUsersGetPrisonUsersByUsernames: stubGetPrisonUsersByUsernames,
  stubManageUsersGetCaseloads: stubGetUserCaseloads,
  stubManageUsersPing: ping,
}
