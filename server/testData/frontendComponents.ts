import type { AvailableComponent, CaseLoad, Component, ComponentsResponse } from '../data/frontendComponentsClient'
import { agencyDetails } from './prisonApi'

const emptyComponent: Component = {
  html: '',
  css: [],
  javascript: [],
}

const caseload: CaseLoad = {
  caseLoadId: agencyDetails.agencyId,
  description: agencyDetails.description,
  type: agencyDetails.agencyType,
  caseloadFunction: 'GENERAL',
  currentlyActive: true,
}

// eslint-disable-next-line import/prefer-default-export
export function mockFrontendComponentResponse(
  components: Partial<Record<AvailableComponent, Component>> = {},
  activeCaseload: CaseLoad | null = caseload,
): ComponentsResponse {
  return {
    header: emptyComponent,
    footer: emptyComponent,
    ...components,
    meta: {
      activeCaseLoad: activeCaseload,
      caseLoads: [caseload],
      services: [],
    },
  }
}
