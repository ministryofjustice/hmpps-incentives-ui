import nock from 'nock'

import config from '../config'
import { getSingleCaseload, getMultipleCaseload } from '../testData/manageUsersApi'
import ManageUsersApiClient from './manageUsersApiClient'

jest.mock('@ministryofjustice/hmpps-auth-clients')

const token = { access_token: 'token-1', expires_in: 300 }

describe('manageUsersApiClient', () => {
  let fakeManageUsersApiClient: nock.Scope
  let manageUsersApiClient: ManageUsersApiClient

  beforeEach(() => {
    fakeManageUsersApiClient = nock(config.apis.manageUsersApi.url)
    manageUsersApiClient = new ManageUsersApiClient()
  })

  afterEach(() => {
    jest.resetAllMocks()
    nock.cleanAll()
  })

  describe('getUser', () => {
    it('should return data from api', async () => {
      const response = { data: 'data' }

      fakeManageUsersApiClient
        .get('/users/me')
        .matchHeader('authorization', `Bearer ${token.access_token}`)
        .reply(200, response)

      const output = await manageUsersApiClient.getUser(token.access_token)
      expect(output).toEqual(response)
    })
  })

  describe('getPrisonUsersByUsernames', () => {
    it('should return the prison users that were found', async () => {
      const response = { MARY_GEN: { username: 'MARY_GEN', firstName: 'Mary', lastName: 'Smith' } }
      fakeManageUsersApiClient
        .post('/prisonusers/find-by-usernames', ['MARY_GEN', 'UNKNOWN'])
        .matchHeader('authorization', `Bearer ${token.access_token}`)
        .reply(200, response)

      await expect(
        manageUsersApiClient.getPrisonUsersByUsernames(token.access_token, ['MARY_GEN', 'UNKNOWN']),
      ).resolves.toEqual(response)
    })

    it('tries again after a brief fault', async () => {
      const response = { MARY_GEN: { username: 'MARY_GEN', firstName: 'Mary', lastName: 'Smith' } }
      fakeManageUsersApiClient.post('/prisonusers/find-by-usernames').reply(503)
      fakeManageUsersApiClient.post('/prisonusers/find-by-usernames').reply(200, response)

      await expect(manageUsersApiClient.getPrisonUsersByUsernames(token.access_token, ['MARY_GEN'])).resolves.toEqual(
        response,
      )
    })

    it.each([403, 404, 500])('should throw when the API responds with %s', async status => {
      fakeManageUsersApiClient.post('/prisonusers/find-by-usernames').times(3).reply(status)

      await expect(manageUsersApiClient.getPrisonUsersByUsernames(token.access_token, ['MARY_GEN'])).rejects.toThrow()
    })
  })

  describe('getUserWithSingleCaseload', () => {
    it('returns data from Manage Users API for a user with a single caseload', async () => {
      const apiResponse = getSingleCaseload()
      fakeManageUsersApiClient
        .get('/users/me/caseloads')
        .matchHeader('authorization', `Bearer ${token.access_token}`)
        .reply(200, apiResponse)

      const result = await manageUsersApiClient.getUserCaseLoads(token.access_token)

      expect(result).toEqual(apiResponse)
    })
  })

  describe('getUserWithMultipleCaseload', () => {
    it('returns data from Manage Users API for a user with multiple caseloads', async () => {
      const apiResponse = getMultipleCaseload()
      fakeManageUsersApiClient
        .get('/users/me/caseloads')
        .matchHeader('authorization', `Bearer ${token.access_token}`)
        .reply(200, apiResponse)

      const result = await manageUsersApiClient.getUserCaseLoads(token.access_token)

      expect(result).toEqual(apiResponse)
    })
  })
})
