import type { Express } from 'express'
import request from 'supertest'

import { maintainPrisonerIncentiveLevelRole } from '../data/constants'
import { appWithAllRoutes, MockUserService } from './testutils/appSetup'
import ManageUsersApiClient from '../data/manageUsersApiClient'
import { clearPrisonNameCache } from '../data/prisonNames'
import { PrisonRegisterApi } from '../data/prisonRegisterApi'
import { emptyIncentiveReviewHistory, IncentivesApi } from '../data/incentivesApi'
import { OffenderSearchClient } from '../data/offenderSearch'
import { clearStaffNameCache } from '../data/staffNames'
import { sampleReviewHistory, emptyIncentiveSummaryForBooking } from '../testData/incentivesApi'
import { sampleOffenderDetails } from '../testData/offenderSearch'
import { samplePrisonNames } from '../testData/prisonRegisterApi'
import { mockRestClientError } from '../testData/restClientError'
import { makeMockUser } from './testutils/mockUsers'

jest.mock('@ministryofjustice/hmpps-auth-clients')
jest.mock('../data/manageUsersApiClient')
jest.mock('../data/prisonRegisterApi')
jest.mock('../data/incentivesApi')
jest.mock('../services/userService')
jest.mock('../data/offenderSearch')

let app: Express

const prisonerNumber = 'A8083DY'

const manageUsersApiClient = ManageUsersApiClient.prototype as jest.Mocked<ManageUsersApiClient>
const prisonRegisterApi = PrisonRegisterApi.prototype as jest.Mocked<PrisonRegisterApi>
const offenderSearch = OffenderSearchClient.prototype as jest.Mocked<OffenderSearchClient>
const incentivesApi = IncentivesApi.prototype as jest.Mocked<IncentivesApi>

beforeEach(() => {
  offenderSearch.getPrisoner.mockResolvedValue(sampleOffenderDetails)
  clearStaffNameCache()
  manageUsersApiClient.getPrisonUsersByUsernames.mockResolvedValue({
    NOMIS_USER: { username: 'NOMIS_USER', firstName: 'MARY', lastName: 'SCOTT' },
  })
  clearPrisonNameCache()
  prisonRegisterApi.getPrisonNames.mockResolvedValue(samplePrisonNames)
  incentivesApi.getIncentiveSummaryForPrisoner.mockResolvedValue(sampleReviewHistory)

  app = appWithAllRoutes({})
})

afterEach(() => {
  jest.resetAllMocks()
})

const mockMoorlandUserWithRole = makeMockUser({ caseloads: ['MDI'], roles: [maintainPrisonerIncentiveLevelRole] })
const mockMoorlandUserWithoutRole = makeMockUser({ caseloads: ['MDI'], roles: [] })
const mockLeedsUserWithRole = makeMockUser({ caseloads: ['LEI'], roles: [maintainPrisonerIncentiveLevelRole] })

describe('GET /incentive-reviews/prisoner/', () => {
  it('should make the expected API calls', () => {
    return request(app)
      .get(`/incentive-reviews/prisoner/${prisonerNumber}`)
      .expect(200)
      .expect('Content-Type', /html/)
      .expect(() => {
        expect(offenderSearch.getPrisoner).toHaveBeenCalledWith(prisonerNumber)
        expect(prisonRegisterApi.getPrisonNames).toHaveBeenCalledTimes(1)
        expect(manageUsersApiClient.getPrisonUsersByUsernames).toHaveBeenCalledWith(
          undefined,
          expect.arrayContaining(['SYSTEM_USER']),
        )
        expect(incentivesApi.getIncentiveSummaryForPrisoner).toHaveBeenCalledWith(prisonerNumber)
      })
  })

  describe('when the prisoner has no incentive reviews', () => {
    beforeEach(() => {
      app = appWithAllRoutes({
        mockUserService: new MockUserService(mockMoorlandUserWithRole),
      })

      incentivesApi.getIncentiveSummaryForPrisoner.mockResolvedValue(emptyIncentiveReviewHistory)
    })

    it('still renders the template and allow recording of an incentive review', () => {
      return request(app)
        .get(`/incentive-reviews/prisoner/${prisonerNumber}`)
        .expect(200)
        .expect('Content-Type', /html/)
        .expect(res => {
          expect(res.request.url).toContain('/incentive-reviews/prisoner/A8083DY')
          expect(res.text).toContain('Smith, John')
          expect(res.text).toContain('Not reviewed')
          expect(res.text).not.toContain('Next review due by')
          expect(res.text).toContain('Incentive level history')
          expect(res.text).toContain('has no incentive level history')
          expect(res.text).toContain('Record incentive level')
        })
    })
  })

  it('should render the correct template with the correct data', () => {
    return request(app)
      .get(`/incentive-reviews/prisoner/${prisonerNumber}`)
      .expect(200)
      .expect('Content-Type', /html/)
      .expect(res => {
        expect(res.request.url).toContain('/incentive-reviews/prisoner/A8083DY')
        expect(res.text).toContain('Incentive level history')
        expect(res.text).toContain('SYSTEM_USER_COMMENT')
        expect(res.text).toContain('15 August 2017, 16:04')
        expect(res.text).toContain('Smith, John')
      })
  })

  it('should allow user to update iep if user is in case load and has CORRECT role', () => {
    app = appWithAllRoutes({
      mockUserService: new MockUserService(mockMoorlandUserWithRole),
    })

    return request(app)
      .get(`/incentive-reviews/prisoner/${prisonerNumber}`)
      .expect(200)
      .expect('Content-Type', /html/)
      .expect(res => {
        expect(res.text).toContain('Record incentive level')
      })
  })

  it('should NOT allow user to update iep if user is in case load and has INCORRECT role', () => {
    app = appWithAllRoutes({
      mockUserService: new MockUserService(mockMoorlandUserWithoutRole),
    })

    return request(app)
      .get(`/incentive-reviews/prisoner/${prisonerNumber}`)
      .expect(200)
      .expect('Content-Type', /html/)
      .expect(res => {
        expect(res.text).toContain('Incentive level history')
        expect(res.text).not.toContain('Record incentive level')
      })
  })

  it('should NOT allow user access if user is NOT in case load despite CORRECT role', () => {
    app = appWithAllRoutes({
      mockUserService: new MockUserService(mockLeedsUserWithRole),
    })

    return request(app)
      .get(`/incentive-reviews/prisoner/${prisonerNumber}`)
      .expect(302)
      .expect(res => {
        expect(res.headers.location).toEqual('/')
      })
  })

  it('should filter by level', () => {
    const level = 'Basic'
    return request(app)
      .get(`/incentive-reviews/prisoner/${prisonerNumber}/?incentiveLevel=${level}`)
      .expect(200)
      .expect(res => {
        expect(res.text).not.toContain('There is a problem')
        expect(res.text).toContain('BASIC_SYSTEM_USER_COMMENT')
        expect(res.text).not.toContain('STANDARD_NOMIS_USER_COMMENT')
      })
  })

  it('should filter by date', () => {
    const date = '07%2F08%2F2017'
    return request(app)
      .get(`/incentive-reviews/prisoner/${prisonerNumber}/?fromDate=${date}&toDate=${date}`)
      .expect(200)
      .expect(res => {
        expect(res.text).not.toContain('There is a problem')
        expect(res.text).toContain('ENHANCED_UNKNOWN_USER_COMMENT')
        expect(res.text).not.toContain('STANDARD_NOMIS_USER_COMMENT')
      })
  })

  it('should filter by establishment', () => {
    const establishment = 'LEI'
    return request(app)
      .get(`/incentive-reviews/prisoner/${prisonerNumber}/?agencyId=${establishment}`)
      .expect(200)
      .expect(res => {
        expect(res.text).not.toContain('There is a problem')
        expect(res.text).toContain('LEI')
        expect(res.text).not.toContain('ENHANCED_UNKNOWN_USER_COMMENT')
      })
  })

  it('should filter by all filters', () => {
    const establishment = 'MDI'
    const date = '15%2F08%2F2017'
    const level = 'Standard'
    return request(app)
      .get(
        `/incentive-reviews/prisoner/${prisonerNumber}/?agencyId=${establishment}&fromDate=${date}&toDate=${date}&level=${level}`,
      )
      .expect(200)
      .expect(res => {
        expect(res.text).not.toContain('There is a problem')
        expect(res.text).toContain('STANDARD_NOMIS_USER_COMMENT')
        expect(res.text).not.toContain('ENHANCED_UNKNOWN_USER_COMMENT')
      })
  })

  it.each([
    ['fromDate', 'Enter a from date'],
    ['toDate', 'Enter a to date'],
  ])('should show error when a date is incorrect', (field, expectedError) => {
    return request(app)
      .get(`/incentive-reviews/prisoner/${prisonerNumber}/?${field}=invalid-date`)
      .expect(200)
      .expect(res => {
        expect(res.text).toContain('There is a problem')
        expect(res.text).toContain(expectedError)
      })
  })

  it('should show error if filtered by invalid establishment', () => {
    return request(app)
      .get(`/incentive-reviews/prisoner/${prisonerNumber}/?agencyId=FEI`)
      .expect(200)
      .expect(res => {
        expect(res.text).toContain('There is a problem')
        expect(res.text).toContain('Choose an establishment')
      })
  })

  it('should show error if filtered by invalid incentive level', () => {
    return request(app)
      .get(`/incentive-reviews/prisoner/${prisonerNumber}/?incentiveLevel=EN4`)
      .expect(200)
      .expect(res => {
        expect(res.text).toContain('There is a problem')
        expect(res.text).toContain('Choose an incentive level')
      })
  })

  it('should show error when dates are reversed', () => {
    const establishment = 'MDI'
    const fromDate = '16%2F08%2F2017'
    const toDate = '15%2F08%2F2017'
    const level = 'Standard'
    return request(app)
      .get(
        `/incentive-reviews/prisoner/${prisonerNumber}/?agencyId=${establishment}&fromDate=${fromDate}&toDate=${toDate}&level=${level}`,
      )
      .expect(200)
      .expect(res => {
        expect(res.text).toContain('There is a problem')
        expect(res.text).toContain('Enter a from date which is not after the to date')
        expect(res.text).toContain('Enter a to date which is not before the from date')
      })
  })

  it('should return default message for no incentive level history', () => {
    incentivesApi.getIncentiveSummaryForPrisoner.mockResolvedValue(emptyIncentiveSummaryForBooking)
    return request(app)
      .get(`/incentive-reviews/prisoner/${prisonerNumber}`)
      .expect(200)
      .expect(res => {
        expect(res.text).not.toContain('There is a problem')
        expect(res.text).toContain('John Smith has no incentive level history')
      })
  })

  it('should return default message when no level history is returned for supplied filters', () => {
    const establishment = 'MDI'
    const fromDate = '15%2F08%2F1990'
    const toDate = '15%2F08%2F1991'
    const level = 'Standard'
    return request(app)
      .get(
        `/incentive-reviews/prisoner/${prisonerNumber}/?agencyId=${establishment}&fromDate=${fromDate}&toDate=${toDate}&level=${level}`,
      )
      .expect(200)
      .expect(res => {
        expect(res.text).not.toContain('There is a problem')
        expect(res.text).toContain('There is no incentive level history for the selections you have made')
        expect(res.text).not.toContain('ENHANCED_UNKNOWN_USER_COMMENT')
      })
  })

  it('should return 404 if prisoner is not found', () => {
    offenderSearch.getPrisoner.mockRejectedValue(mockRestClientError(404))
    return request(app)
      .get(`/incentive-reviews/prisoner/${prisonerNumber}`)
      .expect(404)
      .expect(res => {
        expect(res.text).not.toContain('John, Smith')
      })
  })

  it('should show the names of staff, or that the name was not entered if they are not found', () => {
    return request(app)
      .get(`/incentive-reviews/prisoner/${prisonerNumber}`)
      .expect(200)
      .expect(res => {
        expect(res.text).toContain('Mary Scott')
        expect(res.text).toContain('Not entered')
      })
  })

  it('should still show the history if staff names cannot be looked up', () => {
    manageUsersApiClient.getPrisonUsersByUsernames.mockRejectedValue(mockRestClientError(500))
    return request(app)
      .get(`/incentive-reviews/prisoner/${prisonerNumber}`)
      .expect(200)
      .expect(res => {
        expect(res.text).toContain('STANDARD_NOMIS_USER_COMMENT')
        expect(res.text).not.toContain('Mary Scott')
        expect(res.text).toContain('Not entered')
      })
  })

  it('should return unknown agency if not found', () => {
    prisonRegisterApi.getPrisonNames.mockResolvedValue([])
    return request(app)
      .get(`/incentive-reviews/prisoner/${prisonerNumber}`)
      .expect(200)
      .expect(res => {
        expect(res.text).toContain('Unknown Establishment')
      })
  })
  it('should still show the history if prison names cannot be looked up', () => {
    prisonRegisterApi.getPrisonNames.mockRejectedValue(mockRestClientError(500))
    return request(app)
      .get(`/incentive-reviews/prisoner/${prisonerNumber}`)
      .expect(200)
      .expect(res => {
        expect(res.text).toContain('STANDARD_NOMIS_USER_COMMENT')
        expect(res.text).toContain('Unknown Establishment')
      })
  })

  it('should name reviews recorded while in transfer', () => {
    const [review] = sampleReviewHistory.iepDetails
    incentivesApi.getIncentiveSummaryForPrisoner.mockResolvedValue({
      ...sampleReviewHistory,
      iepDetails: [{ ...review, agencyId: 'TRN' }],
    })
    return request(app)
      .get(`/incentive-reviews/prisoner/${prisonerNumber}/?agencyId=TRN`)
      .expect(200)
      .expect(res => {
        expect(res.text).not.toContain('There is a problem')
        expect(res.text).not.toContain('Unknown Establishment')
        expect(res.text).toMatch(/<option value="TRN" selected>\s*Transfer/)
      })
  })
})
