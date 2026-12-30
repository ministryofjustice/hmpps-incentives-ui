import { getSentAuditEvents, resetStubs } from '../mockApis/wiremock'

import auth from '../mockApis/auth'
import tokenVerification from '../mockApis/tokenVerification'
import prisonApi from '../mockApis/prisonApi'
import incentivesApi from '../mockApis/incentivesApi'
import manageUsersApi from '../mockApis/manageUsersApi'
import offenderSearchApi from '../mockApis/offenderSearchApi'
import frontendComponents from '../mockApis/frontendComponents'
import locationsInsidePrisonApi from '../mockApis/locationsInsidePrisonApi'

export default (on: Cypress.PluginEvents) => {
  on('task', {
    resetStubs,
    getSentAuditEvents,

    ...auth,
    ...tokenVerification,
    ...frontendComponents,

    stubIncentivesApiPing: incentivesApi.stubPing,
    stubGetIncentivesLevelBasic: incentivesApi.stubGetIncentivesLevelBasic,
    stubGetIncentivesLevelStandard: incentivesApi.stubGetIncentivesLevelStandard,
    stubGetIncentivesSorted: incentivesApi.stubGetIncentivesSorted,
    stubGetIncentiveSummaryForPrisoner: incentivesApi.stubGetIncentiveSummaryForPrisoner,
    stubUpdateIncentiveLevelForPrisoner: incentivesApi.stubUpdateIncentiveLevelForPrisoner,

    stubIncentiveLevels: incentivesApi.stubIncentiveLevels,
    stubIncentiveLevel: incentivesApi.stubIncentiveLevel,
    stubCreateIncentiveLevel: incentivesApi.stubCreateIncentiveLevel,
    stubPatchIncentiveLevel: incentivesApi.stubPatchIncentiveLevel,
    stubPrisonIncentiveLevels: incentivesApi.stubPrisonIncentiveLevels,
    stubPrisonIncentiveLevel: incentivesApi.stubPrisonIncentiveLevel,
    stubPatchPrisonIncentiveLevel: incentivesApi.stubPatchPrisonIncentiveLevel,

    stubManageUser: manageUsersApi.stubManageUser,
    stubManageUsersGetPrisonUsersByUsernames: manageUsersApi.stubManageUsersGetPrisonUsersByUsernames,
    stubManageUsersGetCaseloads: manageUsersApi.stubManageUsersGetCaseloads,
    stubManageUsersPing: manageUsersApi.stubManageUsersPing,
    stubManageUsersUserCaseloads: manageUsersApi.stubManageUsersGetCaseloads,

    stubPrisonApiPing: prisonApi.stubPing,
    stubPrisonApiImages: prisonApi.stubGetImage,
    stubGetPrisonerDetails: prisonApi.stubGetPrisonerDetails,
    stubGetPrisonerFullDetailsTrue: prisonApi.stubGetPrisonerFullDetailsTrue,
    stubGetPrisonerFullDetailsFalse: prisonApi.stubGetPrisonerFullDetailsFalse,
    stubGetAgency: prisonApi.stubGetAgency,

    stubGetPrisoner: offenderSearchApi.stubGetPrisoner,
    stubOffenderSearchApiPing: offenderSearchApi.stubPing,

    stubPrisonTopLevelLocations: locationsInsidePrisonApi.stubPrisonTopLevelLocations,
    stubLocationsInsidePrisonApiPing: locationsInsidePrisonApi.stubPing,
  })
}
