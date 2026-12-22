import nock from 'nock'

import config from '../config'
import { samplePrisonNames } from '../testData/prisonRegisterApi'
import { PrisonRegisterApi } from './prisonRegisterApi'

describe('PrisonRegisterApi', () => {
  afterEach(() => {
    nock.cleanAll()
  })

  it('should return names of all prisons without needing a token', async () => {
    nock(config.apis.prisonRegisterApi.url, { badheaders: ['authorization'] })
      .get('/prisons/names')
      .reply(200, samplePrisonNames)

    await expect(new PrisonRegisterApi().getPrisonNames()).resolves.toEqual(samplePrisonNames)
  })
})
