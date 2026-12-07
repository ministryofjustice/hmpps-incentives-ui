export const National = 'National' as const

export interface PgdRegion {
  name: string
  code: string
}

/**
 * Regions (prison groups) that analytics charts can be viewed for.
 * The names must match the `pgd_region` column of the source tables exactly,
 * because a region's rows are picked out by its name.
 */
export const pgdRegions = {
  BCN: 'Bedfordshire, Cambridgeshire and Norfolk Group',
  CL: 'Cumbria and Lancashire Group',
  EM: 'East Midlands Group',
  GMMC: 'Greater Manchester, Merseyside and Cheshire Group',
  HES: 'Hertfordshire, Essex and Suffolk Group',
  WLS: 'HMPPS Wales',
  IFNP: 'Immigration Removal and Foreign National Prisons Group',
  KSS: 'Kent, Surrey and Sussex Group',
  LNDN: 'London Group',
  LTHS: 'Long Term & High Security',
  CNTR: 'Privately Managed Prisons',
  SC: 'South Central Group',
  SW: 'South West Group',
  TW: 'Tees and Wear Group',
  WM: 'West Midlands Group',
  // NB: the source tables use a typographic apostrophe (U+2019) in this name
  WMN: 'Women’s Estate',
  YRKS: 'Yorkshire Group',
  YCS: 'Youth Custody Estate',
}

export type PgdRegionCode = keyof typeof pgdRegions

/**
 * Names that the source tables used before the regions were renamed in November 2026.
 * The sample tables used in tests and in non-production environments still have these names,
 * so they are translated to the current name when a table is read.
 *
 * NB: "North Midlands" is not listed because no current region replaces it.
 */
const previousPgdRegionNames = new Map<string, PgdRegionCode>([
  ['Avon and South Dorset', 'SW'],
  ['Bedfordshire, Cambridgeshire and Norfolk', 'BCN'],
  ['Contracted', 'CNTR'],
  ['Cumbria and Lancashire', 'CL'],
  ['Devon and North Dorset', 'SW'],
  ['East Midlands', 'EM'],
  ['Greater Manchester, Merseyside and Cheshire', 'GMMC'],
  ['Hertfordshire, Essex and Suffolk', 'HES'],
  ['Immigration and foreign national prisons', 'IFNP'],
  ['Kent, Surrey and Sussex', 'KSS'],
  ['London', 'LNDN'],
  ['Long-term and high security', 'LTHS'],
  ['South Central', 'SC'],
  ['Tees and Wear', 'TW'],
  ['Wales', 'WLS'],
  ['West Midlands', 'WM'],
  ['Women', 'WMN'],
  ['Yorkshire', 'YRKS'],
  ['Youth custody service', 'YCS'],
])

export default class PgdRegionService {
  static getAllPgdRegions(): PgdRegion[] {
    return Object.entries(pgdRegions).map(([code, name]) => {
      return { code, name }
    })
  }

  static getPgdRegionByCode(pgdRegionCode: PgdRegionCode): PgdRegion {
    const pgdRegionName = pgdRegions[pgdRegionCode]
    if (pgdRegionName) {
      return { code: pgdRegionCode, name: pgdRegionName }
    }

    return null
  }

  static getPgdRegionByName(pgdRegionName: string): PgdRegion {
    for (const [code, name] of Object.entries(pgdRegions)) {
      if (name === pgdRegionName) {
        return { code, name }
      }
    }

    return null
  }

  /**
   * Returns the current name of a region given a name found in a source table.
   * Names that are not recognised as a previous name are returned unchanged.
   */
  static getCurrentPgdRegionName(pgdRegionName: string): string {
    const pgdRegionCode = previousPgdRegionNames.get(pgdRegionName)
    return pgdRegionCode ? pgdRegions[pgdRegionCode] : pgdRegionName
  }
}
