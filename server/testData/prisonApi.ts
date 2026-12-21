import type { Agency } from '../data/prisonApi'

export const sampleAgencies: Record<string, Agency> = {
  LEI: {
    agencyId: 'LEI',
    description: 'Leeds (HMP)',
    agencyType: 'INST',
    active: true,
  },
  MDI: {
    agencyId: 'MDI',
    description: 'Moorland (HMP & YOI)',
    agencyType: 'INST',
    active: true,
  },
  WRI: {
    agencyId: 'WRI',
    description: 'Whitemoor (HMP & YOI)',
    agencyType: 'INST',
    active: true,
  },
}

export const agencyDetails: Agency = {
  agencyId: 'MDI',
  description: 'Moorland (HMP & YOI)',
  agencyType: 'INST',
  active: true,
}

export function getAgencyMockImplementation(agencyId: string): Promise<Agency> {
  return new Promise((resolve, reject) => {
    if (agencyId in sampleAgencies) {
      resolve(sampleAgencies[agencyId])
    } else {
      // eslint-disable-next-line prefer-promise-reject-errors
      reject({ status: 404, message: 'Not Found' })
    }
  })
}
