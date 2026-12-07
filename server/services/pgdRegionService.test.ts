import PgdRegionService, { type PgdRegionCode } from './pgdRegionService'

describe('PgdRegion Service', () => {
  it('getAllPgdRegions() returns all PgdRegions', () => {
    const allGroups = PgdRegionService.getAllPgdRegions()
    expect(allGroups.length).toEqual(18)
    expect(allGroups).toContainEqual({ code: 'WM', name: 'West Midlands Group' })
  })

  describe('getPgdRegionByCode()', () => {
    it('returns the PgdRegion if it can find the prison code', () => {
      const pgdRegion = PgdRegionService.getPgdRegionByCode('WM')
      expect(pgdRegion.name).toEqual('West Midlands Group')
    })

    it('does not return a PgdRegion if it cannot find one', () => {
      const pgdRegion = PgdRegionService.getPgdRegionByCode('test' as PgdRegionCode)
      expect(pgdRegion).toBeNull()
    })

    it.each(['ASD', 'DND', 'NM'])('does not return a PgdRegion for code %s which is no longer used', code => {
      const pgdRegion = PgdRegionService.getPgdRegionByCode(code as PgdRegionCode)
      expect(pgdRegion).toBeNull()
    })
  })

  describe('getPgdRegionByName', () => {
    it('when it can find it by name, returns the correct region', () => {
      const pgdRegion = PgdRegionService.getPgdRegionByName('West Midlands Group')
      expect(pgdRegion.name).toEqual('West Midlands Group')
      expect(pgdRegion.code).toEqual('WM')
    })

    it('returns undefined when it cannot find a matching PGD Region', () => {
      const pgdRegion = PgdRegionService.getPgdRegionByName('Non-existant West Midlands')
      expect(pgdRegion).toBeNull()
    })
  })

  describe('getCurrentPgdRegionName()', () => {
    it.each([
      ['Wales', 'HMPPS Wales'],
      ['Contracted', 'Privately Managed Prisons'],
      ['London', 'London Group'],
      ['Long-term and high security', 'Long Term & High Security'],
      ['Women', 'Women’s Estate'],
      ['Youth custody service', 'Youth Custody Estate'],
    ])('translates previous name "%s" to "%s"', (previousName, currentName) => {
      expect(PgdRegionService.getCurrentPgdRegionName(previousName)).toEqual(currentName)
    })

    it.each(['Avon and South Dorset', 'Devon and North Dorset'])(
      'translates "%s" to the region that replaced it',
      previousName => {
        expect(PgdRegionService.getCurrentPgdRegionName(previousName)).toEqual('South West Group')
      },
    )

    it('returns current names unchanged', () => {
      for (const { name } of PgdRegionService.getAllPgdRegions()) {
        expect(PgdRegionService.getCurrentPgdRegionName(name)).toEqual(name)
      }
    })

    it.each(['North Midlands', 'Some New Group', ''])('returns unrecognised name "%s" unchanged', name => {
      expect(PgdRegionService.getCurrentPgdRegionName(name)).toEqual(name)
    })

    it('translates every previous name to a region that can be viewed', () => {
      const previousNames = [
        'Avon and South Dorset',
        'Bedfordshire, Cambridgeshire and Norfolk',
        'Contracted',
        'Cumbria and Lancashire',
        'Devon and North Dorset',
        'East Midlands',
        'Greater Manchester, Merseyside and Cheshire',
        'Hertfordshire, Essex and Suffolk',
        'Immigration and foreign national prisons',
        'Kent, Surrey and Sussex',
        'London',
        'Long-term and high security',
        'South Central',
        'Tees and Wear',
        'Wales',
        'West Midlands',
        'Women',
        'Yorkshire',
        'Youth custody service',
      ]
      for (const previousName of previousNames) {
        const currentName = PgdRegionService.getCurrentPgdRegionName(previousName)
        expect(currentName).not.toEqual(previousName)
        expect(PgdRegionService.getPgdRegionByName(currentName)).not.toBeNull()
      }
    })
  })
})
