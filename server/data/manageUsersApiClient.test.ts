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

  describe('getUserByUsername', () => {
    it('should return the user', async () => {
      const response = { username: 'MARY_GEN', name: 'Mary Smith' }
      fakeManageUsersApiClient
        .get('/users/MARY_GEN')
        .matchHeader('authorization', `Bearer ${token.access_token}`)
        .reply(200, response)

      await expect(manageUsersApiClient.getUserByUsername(token.access_token, 'MARY_GEN')).resolves.toEqual(response)
    })

    it('should return null if the user is not found', async () => {
      fakeManageUsersApiClient.get('/users/UNKNOWN').reply(404)

      await expect(manageUsersApiClient.getUserByUsername(token.access_token, 'UNKNOWN')).resolves.toBeNull()
    })

    it('should throw other errors', async () => {
      fakeManageUsersApiClient.get('/users/MARY_GEN').reply(403)

      await expect(manageUsersApiClient.getUserByUsername(token.access_token, 'MARY_GEN')).rejects.toThrow()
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
