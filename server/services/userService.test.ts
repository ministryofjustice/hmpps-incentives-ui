import UserService from './userService'
import ManageUsersApiClient, { type User } from '../data/manageUsersApiClient'

jest.mock('../data/manageUsersApiClient')

const token = 'some token'

describe('UserService', () => {
  let manageUsersApiClient: jest.Mocked<ManageUsersApiClient>
  let userService: UserService

  describe('getUser()', () => {
    beforeEach(() => {
      manageUsersApiClient = new ManageUsersApiClient() as jest.Mocked<ManageUsersApiClient>
      userService = new UserService(manageUsersApiClient)
    })

    it('Retrieves and formats user name', async () => {
      manageUsersApiClient.getUser.mockResolvedValue({ name: 'john smith' } as User)

      manageUsersApiClient.getUserCaseLoads.mockResolvedValue({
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
      })

      const result = await userService.getUser(token)

      expect(result.displayName).toEqual('John Smith')
    })

    it('returns activeCaseload and activeCaseloads', async () => {
      const authUser = {
        name: 'john smith',
      }
      manageUsersApiClient.getUser.mockResolvedValue(authUser as User)

      const activeCaseload = {
        id: 'MDI',
        name: 'Moorland (HMP & YOI)',
      }
      const allCaseloads = [
        {
          id: 'TEST',
          name: 'Test Prison',
        },
      ]
      const userCaseloads = {
        activeCaseload,
        caseloads: allCaseloads,
      }

      manageUsersApiClient.getUserCaseLoads.mockResolvedValue(userCaseloads)

      const result = await userService.getUser(token)

      expect(result.activeCaseload).toEqual(activeCaseload)
      expect(result.caseloads).toEqual(allCaseloads)
    })

    it.each([
      {
        scenario: 'only activeCaseload',
        activeCaseload: {
          id: 'MDI',
          name: 'Moorland (HMP & YOI)',
        },
      },
      {
        scenario: 'only caseloads',
        allCaseloads: [
          {
            id: 'TEST',
            name: 'Test Prison',
          },
        ],
      },
      { scenario: 'neither activeCaseload or caseloads' },
    ])('getUserCaseloads is called when $scenario parsed in', async params => {
      const authUser = {
        name: 'john smith',
      }
      manageUsersApiClient.getUser.mockResolvedValue(authUser as User)

      const { activeCaseload, allCaseloads } = params

      const userCaseloads = {
        activeCaseload: activeCaseload || {
          id: 'MDI',
          name: 'Moorland (HMP & YOI)',
        },
        caseloads: allCaseloads || [
          {
            id: 'TEST',
            name: 'Test Prison',
          },
        ],
      }

      manageUsersApiClient.getUserCaseLoads.mockResolvedValue(userCaseloads)

      await userService.getUser(token, activeCaseload, allCaseloads)

      expect(manageUsersApiClient.getUserCaseLoads).toHaveBeenCalled()
    })

    it('getUserCaseloads is not called when both activeCaseload and caseloads parsed in', async () => {
      const authUser = {
        name: 'john smith',
      }
      manageUsersApiClient.getUser.mockResolvedValue(authUser as User)

      const activeCaseload = {
        id: 'MDI',
        name: 'Moorland (HMP & YOI)',
      }
      const allCaseloads = [
        {
          id: 'TEST',
          name: 'Test Prison',
        },
      ]

      await userService.getUser(token, activeCaseload, allCaseloads)

      expect(manageUsersApiClient.getUserCaseLoads).not.toHaveBeenCalled()
    })

    it('Propagates error', async () => {
      manageUsersApiClient.getUser.mockRejectedValue(new Error('some error'))

      await expect(userService.getUser(token)).rejects.toEqual(new Error('some error'))
    })
  })
})
