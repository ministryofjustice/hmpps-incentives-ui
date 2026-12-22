import { asSystem, RestClient, type SanitisedError } from '@ministryofjustice/hmpps-rest-client'
import config from '../config'
import logger from '../../logger'

export interface Agency {
  agencyId: string
  description: string
  agencyType: string
  active: boolean
}

export class PrisonApi extends RestClient {
  constructor(token: string) {
    super('HMPPS Prison API', config.apis.hmppsPrisonApi, logger, {
      getToken: async () => token,
    })
  }

  async getImageByPrisonerNumber(prisonerNumber: string): Promise<Buffer | null> {
    return this.get<Buffer>(
      {
        path: `/api/bookings/offenderNo/${encodeURIComponent(prisonerNumber)}/image/data`,
        query: { fullSizeImage: 'false' },
      },
      asSystem(),
    ).catch((error: SanitisedError): null => {
      const status = error?.responseStatus
      if (status === 403 || status === 404) {
        // return null if unauthorised or not found
        return null
      }
      throw error
    })
  }

  getAgency(agencyId: string, activeOnly = true): Promise<Agency> {
    return this.get<Agency>(
      {
        path: `/api/agencies/${encodeURIComponent(agencyId)}`,
        query: { activeOnly: activeOnly.toString() },
      },
      asSystem(),
    )
  }
}
