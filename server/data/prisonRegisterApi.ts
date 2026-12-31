import { RestClient } from '@ministryofjustice/hmpps-rest-client'

import config from '../config'
import logger from '../../logger'

export interface PrisonName {
  prisonId: string
  prisonName: string
}

export class PrisonRegisterApi extends RestClient {
  constructor() {
    super('Prison Register API', config.apis.prisonRegisterApi, logger)
  }

  /**
   * Names of all prisons, including those that have closed.
   * This information is public so no token is needed.
   */
  getPrisonNames(): Promise<PrisonName[]> {
    return this.get<PrisonName[]>({ path: '/prisons/names' })
  }
}
