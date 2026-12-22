interface Agency {
  agencyId: string
  description: string
  agencyType: string
  active: boolean
}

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
