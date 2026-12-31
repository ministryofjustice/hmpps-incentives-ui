import { samplePrisonNames } from '../testData/prisonRegisterApi'
import { mockRestClientError } from '../testData/restClientError'
import { clearPrisonNameCache, getPrisonNames } from './prisonNames'
import { PrisonRegisterApi } from './prisonRegisterApi'

jest.mock('./prisonRegisterApi')

describe('getPrisonNames', () => {
  let prisonRegisterApi: jest.Mocked<PrisonRegisterApi>

  beforeEach(() => {
    jest.useFakeTimers({ now: new Date('2026-12-21T12:00:00Z') })
    clearPrisonNameCache()
    prisonRegisterApi = new PrisonRegisterApi() as jest.Mocked<PrisonRegisterApi>
    prisonRegisterApi.getPrisonNames.mockResolvedValue(samplePrisonNames)
  })

  afterEach(() => {
    jest.useRealTimers()
    jest.resetAllMocks()
  })

  it('returns names by prison ID, including places that are not prisons', async () => {
    const names = await getPrisonNames(prisonRegisterApi)

    expect(names.get('MDI')).toEqual('Moorland (HMP & YOI)')
    expect(names.get('TRN')).toEqual('Transfer')
    expect(names.get('OUT')).toEqual('Outside')
    expect(names.has('XXX')).toBe(false)
  })

  it('remembers names for an hour', async () => {
    await getPrisonNames(prisonRegisterApi)
    jest.setSystemTime(new Date('2026-12-21T12:59:59Z'))
    await getPrisonNames(prisonRegisterApi)
    expect(prisonRegisterApi.getPrisonNames).toHaveBeenCalledTimes(1)

    jest.setSystemTime(new Date('2026-12-21T13:00:00Z'))
    prisonRegisterApi.getPrisonNames.mockResolvedValue([{ prisonId: 'MDI', prisonName: 'New name' }])
    const names = await getPrisonNames(prisonRegisterApi)
    expect(names.get('MDI')).toEqual('New name')
  })

  it('shares one look up between requests that arrive together, whether or not it succeeds', async () => {
    const getTogether = () => Promise.all([1, 2, 3].map(() => getPrisonNames(prisonRegisterApi)))

    prisonRegisterApi.getPrisonNames.mockRejectedValueOnce(mockRestClientError(500))
    const failed = await getTogether()
    expect(failed.map(names => names.has('MDI'))).toEqual([false, false, false])
    expect(prisonRegisterApi.getPrisonNames).toHaveBeenCalledTimes(1)

    jest.setSystemTime(new Date('2026-12-21T12:01:00Z'))
    const succeeded = await getTogether()
    expect(succeeded.map(names => names.has('MDI'))).toEqual([true, true, true])
    expect(prisonRegisterApi.getPrisonNames).toHaveBeenCalledTimes(2)
  })

  it('carries on with the names it has if they cannot be refreshed, then tries again a minute later', async () => {
    await getPrisonNames(prisonRegisterApi)

    jest.setSystemTime(new Date('2026-12-21T13:00:00Z'))
    prisonRegisterApi.getPrisonNames.mockRejectedValue(mockRestClientError(500))
    expect((await getPrisonNames(prisonRegisterApi)).get('MDI')).toEqual('Moorland (HMP & YOI)')
    expect((await getPrisonNames(prisonRegisterApi)).get('MDI')).toEqual('Moorland (HMP & YOI)')
    expect(prisonRegisterApi.getPrisonNames).toHaveBeenCalledTimes(2)

    jest.setSystemTime(new Date('2026-12-21T13:01:00Z'))
    await getPrisonNames(prisonRegisterApi)
    expect(prisonRegisterApi.getPrisonNames).toHaveBeenCalledTimes(3)
  })

  it('does not fail if names have never been looked up, and tries again a minute later', async () => {
    prisonRegisterApi.getPrisonNames.mockRejectedValueOnce(mockRestClientError(500))

    const firstNames = await getPrisonNames(prisonRegisterApi)
    expect(firstNames.has('MDI')).toBe(false)
    expect(firstNames.get('TRN')).toEqual('Transfer')

    jest.setSystemTime(new Date('2026-12-21T12:00:59Z'))
    const namesWithinTheMinute = await getPrisonNames(prisonRegisterApi)
    expect(namesWithinTheMinute.has('MDI')).toBe(false)
    expect(namesWithinTheMinute.get('TRN')).toEqual('Transfer')
    expect(prisonRegisterApi.getPrisonNames).toHaveBeenCalledTimes(1)

    jest.setSystemTime(new Date('2026-12-21T12:01:00Z'))
    const namesAfterAMinute = await getPrisonNames(prisonRegisterApi)
    expect(namesAfterAMinute.get('MDI')).toEqual('Moorland (HMP & YOI)')
    expect(prisonRegisterApi.getPrisonNames).toHaveBeenCalledTimes(2)
  })
})
