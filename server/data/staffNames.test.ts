import { mockRestClientError } from '../testData/restClientError'
import ManageUsersApiClient, { type PrisonUser } from './manageUsersApiClient'
import { clearStaffNameCache, getStaffNames } from './staffNames'

jest.mock('./manageUsersApiClient')

const systemToken = 'system-token'
const mary: PrisonUser = { username: 'MARY_GEN', firstName: 'MARY ANN', lastName: 'SMITH-JONES' }
const barry: PrisonUser = { username: 'BARRY_GEN', firstName: 'Barry', lastName: 'Harrison' }

/** Like the real API, leaves out usernames that do not belong to prison staff */
const found = (users: PrisonUser[], usernames: string[]): Record<string, PrisonUser> =>
  Object.fromEntries(users.filter(user => usernames.includes(user.username)).map(user => [user.username, user]))

describe('getStaffNames', () => {
  let manageUsersApiClient: jest.Mocked<ManageUsersApiClient>

  beforeEach(() => {
    clearStaffNameCache()
    manageUsersApiClient = new ManageUsersApiClient() as jest.Mocked<ManageUsersApiClient>
    manageUsersApiClient.getPrisonUsersByUsernames.mockImplementation(async (_token, usernames) =>
      found([mary, barry], usernames),
    )
  })

  afterEach(() => {
    jest.useRealTimers()
    jest.resetAllMocks()
  })

  it('returns names in title case, using one lookup for all of them', async () => {
    const names = await getStaffNames(manageUsersApiClient, systemToken, ['MARY_GEN', 'BARRY_GEN'])

    expect(names).toEqual(
      new Map([
        ['MARY_GEN', 'Mary Ann Smith-Jones'],
        ['BARRY_GEN', 'Barry Harrison'],
      ]),
    )
    expect(manageUsersApiClient.getPrisonUsersByUsernames).toHaveBeenCalledTimes(1)
    expect(manageUsersApiClient.getPrisonUsersByUsernames).toHaveBeenCalledWith(systemToken, ['MARY_GEN', 'BARRY_GEN'])
  })

  it('looks up each username once and ignores blank usernames', async () => {
    await getStaffNames(manageUsersApiClient, systemToken, ['MARY_GEN', 'MARY_GEN', '', undefined, null])

    expect(manageUsersApiClient.getPrisonUsersByUsernames).toHaveBeenCalledTimes(1)
    expect(manageUsersApiClient.getPrisonUsersByUsernames).toHaveBeenCalledWith(systemToken, ['MARY_GEN'])
  })

  it('looks up usernames in capitals, as NOMIS holds them', async () => {
    const names = await getStaffNames(manageUsersApiClient, systemToken, ['mary_gen'])

    expect(names.get('mary_gen')).toEqual('Mary Ann Smith-Jones')
    expect(manageUsersApiClient.getPrisonUsersByUsernames).toHaveBeenCalledWith(systemToken, ['MARY_GEN'])
  })

  it('only looks up the names that are not already remembered', async () => {
    await getStaffNames(manageUsersApiClient, systemToken, ['MARY_GEN'])
    manageUsersApiClient.getPrisonUsersByUsernames.mockClear()

    const names = await getStaffNames(manageUsersApiClient, systemToken, ['MARY_GEN', 'BARRY_GEN'])
    expect(names.size).toEqual(2)
    expect(manageUsersApiClient.getPrisonUsersByUsernames).toHaveBeenCalledTimes(1)
    expect(manageUsersApiClient.getPrisonUsersByUsernames).toHaveBeenCalledWith(systemToken, ['BARRY_GEN'])
  })

  it('shows system users as System without a lookup', async () => {
    const names = await getStaffNames(manageUsersApiClient, systemToken, ['INCENTIVES_API'])

    expect(names.get('INCENTIVES_API')).toEqual('System')
    expect(manageUsersApiClient.getPrisonUsersByUsernames).not.toHaveBeenCalled()
  })

  it('remembers names for an hour', async () => {
    jest.useFakeTimers({ now: new Date('2026-12-21T12:00:00Z') })
    await getStaffNames(manageUsersApiClient, systemToken, ['MARY_GEN'])

    jest.setSystemTime(new Date('2026-12-21T12:59:59Z'))
    const names = await getStaffNames(manageUsersApiClient, systemToken, ['MARY_GEN'])
    expect(names.get('MARY_GEN')).toEqual('Mary Ann Smith-Jones')
    expect(manageUsersApiClient.getPrisonUsersByUsernames).toHaveBeenCalledTimes(1)

    jest.setSystemTime(new Date('2026-12-21T13:00:00Z'))
    await getStaffNames(manageUsersApiClient, systemToken, ['MARY_GEN'])
    expect(manageUsersApiClient.getPrisonUsersByUsernames).toHaveBeenCalledTimes(2)
  })

  describe('when 10,000 names are already remembered', () => {
    const usernames = Array.from({ length: 10_000 }, (_, index) => `USER_${index}`)

    beforeEach(async () => {
      jest.useFakeTimers({ now: new Date('2026-12-21T12:00:00Z') })
      manageUsersApiClient.getPrisonUsersByUsernames.mockImplementation(async (_token, names) =>
        Object.fromEntries(names.map(username => [username, { username, firstName: 'Mary', lastName: username }])),
      )
      // the oldest name expires half an hour before the others
      await getStaffNames(manageUsersApiClient, systemToken, usernames.slice(0, 1))
      jest.setSystemTime(new Date('2026-12-21T12:30:00Z'))
      await getStaffNames(manageUsersApiClient, systemToken, usernames.slice(1))
      manageUsersApiClient.getPrisonUsersByUsernames.mockClear()
    })

    it('forgets only the oldest name to make room for a new one', async () => {
      await getStaffNames(manageUsersApiClient, systemToken, ['NEW_USER'])
      manageUsersApiClient.getPrisonUsersByUsernames.mockClear()

      await getStaffNames(manageUsersApiClient, systemToken, ['USER_1', 'USER_9999', 'NEW_USER'])
      expect(manageUsersApiClient.getPrisonUsersByUsernames).not.toHaveBeenCalled()

      await getStaffNames(manageUsersApiClient, systemToken, ['USER_0'])
      expect(manageUsersApiClient.getPrisonUsersByUsernames).toHaveBeenCalledTimes(1)
    })

    it('refreshes an expired name without forgetting another, and treats it as the newest', async () => {
      jest.setSystemTime(new Date('2026-12-21T13:00:00Z'))
      await getStaffNames(manageUsersApiClient, systemToken, ['USER_0'])
      expect(manageUsersApiClient.getPrisonUsersByUsernames).toHaveBeenCalledTimes(1)
      manageUsersApiClient.getPrisonUsersByUsernames.mockClear()

      await getStaffNames(manageUsersApiClient, systemToken, ['USER_1'])
      expect(manageUsersApiClient.getPrisonUsersByUsernames).not.toHaveBeenCalled()

      await getStaffNames(manageUsersApiClient, systemToken, ['NEW_USER'])
      manageUsersApiClient.getPrisonUsersByUsernames.mockClear()
      await getStaffNames(manageUsersApiClient, systemToken, ['USER_0'])
      expect(manageUsersApiClient.getPrisonUsersByUsernames).not.toHaveBeenCalled()
      await getStaffNames(manageUsersApiClient, systemToken, ['USER_1'])
      expect(manageUsersApiClient.getPrisonUsersByUsernames).toHaveBeenCalledTimes(1)
    })
  })

  it('leaves out users that are not prison staff and remembers that', async () => {
    const firstNames = await getStaffNames(manageUsersApiClient, systemToken, ['MARY_GEN', 'UNKNOWN'])
    const secondNames = await getStaffNames(manageUsersApiClient, systemToken, ['MARY_GEN', 'UNKNOWN'])

    expect(firstNames).toEqual(new Map([['MARY_GEN', 'Mary Ann Smith-Jones']]))
    expect(secondNames).toEqual(firstNames)
    expect(manageUsersApiClient.getPrisonUsersByUsernames).toHaveBeenCalledTimes(1)
  })

  it.each([403, 404, 500, 503])('does not remember anyone as missing when the lookup fails with %s', async status => {
    await getStaffNames(manageUsersApiClient, systemToken, ['BARRY_GEN'])
    manageUsersApiClient.getPrisonUsersByUsernames.mockRejectedValueOnce(mockRestClientError(status))

    const firstNames = await getStaffNames(manageUsersApiClient, systemToken, ['MARY_GEN', 'BARRY_GEN'])
    expect(firstNames).toEqual(new Map([['BARRY_GEN', 'Barry Harrison']]))

    const secondNames = await getStaffNames(manageUsersApiClient, systemToken, ['MARY_GEN'])
    expect(secondNames.get('MARY_GEN')).toEqual('Mary Ann Smith-Jones')
  })
})
