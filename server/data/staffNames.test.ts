import { mockRestClientError } from '../testData/restClientError'
import ManageUsersApiClient, { type User } from './manageUsersApiClient'
import { clearStaffNameCache, getStaffNames } from './staffNames'

jest.mock('./manageUsersApiClient')

const systemToken = 'system-token'
const mary: User = { username: 'MARY_GEN', name: 'MARY ANN SMITH-JONES' }
const barry: User = { username: 'BARRY_GEN', name: 'Barry Harrison' }

describe('getStaffNames', () => {
  let manageUsersApiClient: jest.Mocked<ManageUsersApiClient>

  beforeEach(() => {
    clearStaffNameCache()
    manageUsersApiClient = new ManageUsersApiClient() as jest.Mocked<ManageUsersApiClient>
    manageUsersApiClient.getUserByUsername.mockImplementation(
      async (_token, username) => [mary, barry].find(user => user.username === username) ?? null,
    )
  })

  afterEach(() => {
    jest.useRealTimers()
    jest.resetAllMocks()
  })

  it('returns names in title case', async () => {
    const names = await getStaffNames(manageUsersApiClient, systemToken, ['MARY_GEN', 'BARRY_GEN'])

    expect(names).toEqual(
      new Map([
        ['MARY_GEN', 'Mary Ann Smith-Jones'],
        ['BARRY_GEN', 'Barry Harrison'],
      ]),
    )
    expect(manageUsersApiClient.getUserByUsername).toHaveBeenCalledWith(systemToken, 'MARY_GEN')
  })

  it('looks up each username once and ignores blank usernames', async () => {
    await getStaffNames(manageUsersApiClient, systemToken, ['MARY_GEN', 'MARY_GEN', '', undefined, null])

    expect(manageUsersApiClient.getUserByUsername).toHaveBeenCalledTimes(1)
  })

  it('shows system users as System without a lookup', async () => {
    const names = await getStaffNames(manageUsersApiClient, systemToken, ['INCENTIVES_API'])

    expect(names.get('INCENTIVES_API')).toEqual('System')
    expect(manageUsersApiClient.getUserByUsername).not.toHaveBeenCalled()
  })

  it('remembers names for an hour', async () => {
    jest.useFakeTimers({ now: new Date('2026-12-21T12:00:00Z') })
    await getStaffNames(manageUsersApiClient, systemToken, ['MARY_GEN'])

    jest.setSystemTime(new Date('2026-12-21T12:59:59Z'))
    const names = await getStaffNames(manageUsersApiClient, systemToken, ['MARY_GEN'])
    expect(names.get('MARY_GEN')).toEqual('Mary Ann Smith-Jones')
    expect(manageUsersApiClient.getUserByUsername).toHaveBeenCalledTimes(1)

    jest.setSystemTime(new Date('2026-12-21T13:00:00Z'))
    await getStaffNames(manageUsersApiClient, systemToken, ['MARY_GEN'])
    expect(manageUsersApiClient.getUserByUsername).toHaveBeenCalledTimes(2)
  })

  describe('when 10,000 names are already remembered', () => {
    const usernames = Array.from({ length: 10_000 }, (_, index) => `USER_${index}`)

    beforeEach(async () => {
      jest.useFakeTimers({ now: new Date('2026-12-21T12:00:00Z') })
      manageUsersApiClient.getUserByUsername.mockImplementation(async (_token, username) => ({
        username,
        name: username,
      }))
      // the oldest name expires half an hour before the others
      await getStaffNames(manageUsersApiClient, systemToken, usernames.slice(0, 1))
      jest.setSystemTime(new Date('2026-12-21T12:30:00Z'))
      await getStaffNames(manageUsersApiClient, systemToken, usernames.slice(1))
      manageUsersApiClient.getUserByUsername.mockClear()
    })

    it('forgets only the oldest name to make room for a new one', async () => {
      await getStaffNames(manageUsersApiClient, systemToken, ['NEW_USER'])
      manageUsersApiClient.getUserByUsername.mockClear()

      await getStaffNames(manageUsersApiClient, systemToken, ['USER_1', 'USER_9999', 'NEW_USER'])
      expect(manageUsersApiClient.getUserByUsername).not.toHaveBeenCalled()

      await getStaffNames(manageUsersApiClient, systemToken, ['USER_0'])
      expect(manageUsersApiClient.getUserByUsername).toHaveBeenCalledTimes(1)
    })

    it('refreshes an expired name without forgetting another, and treats it as the newest', async () => {
      jest.setSystemTime(new Date('2026-12-21T13:00:00Z'))
      await getStaffNames(manageUsersApiClient, systemToken, ['USER_0'])
      expect(manageUsersApiClient.getUserByUsername).toHaveBeenCalledTimes(1)
      manageUsersApiClient.getUserByUsername.mockClear()

      await getStaffNames(manageUsersApiClient, systemToken, ['USER_1'])
      expect(manageUsersApiClient.getUserByUsername).not.toHaveBeenCalled()

      await getStaffNames(manageUsersApiClient, systemToken, ['NEW_USER'])
      manageUsersApiClient.getUserByUsername.mockClear()
      await getStaffNames(manageUsersApiClient, systemToken, ['USER_0'])
      expect(manageUsersApiClient.getUserByUsername).not.toHaveBeenCalled()
      await getStaffNames(manageUsersApiClient, systemToken, ['USER_1'])
      expect(manageUsersApiClient.getUserByUsername).toHaveBeenCalledTimes(1)
    })
  })

  it('leaves out users that are not found and remembers them', async () => {
    const firstNames = await getStaffNames(manageUsersApiClient, systemToken, ['UNKNOWN'])
    const secondNames = await getStaffNames(manageUsersApiClient, systemToken, ['UNKNOWN'])

    expect(firstNames.has('UNKNOWN')).toBe(false)
    expect(secondNames.has('UNKNOWN')).toBe(false)
    expect(manageUsersApiClient.getUserByUsername).toHaveBeenCalledTimes(1)
  })

  it('leaves out users whose lookup failed, keeps the others and does not remember the failure', async () => {
    manageUsersApiClient.getUserByUsername.mockRejectedValueOnce(mockRestClientError(500))

    const firstNames = await getStaffNames(manageUsersApiClient, systemToken, ['MARY_GEN', 'BARRY_GEN'])
    expect(firstNames).toEqual(new Map([['BARRY_GEN', 'Barry Harrison']]))

    const secondNames = await getStaffNames(manageUsersApiClient, systemToken, ['MARY_GEN'])
    expect(secondNames.get('MARY_GEN')).toEqual('Mary Ann Smith-Jones')
  })
})
