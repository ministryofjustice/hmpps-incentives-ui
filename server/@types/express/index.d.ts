import type { PageViewEventDetails } from '@ministryofjustice/hmpps-audit-client'

import type { UserDetails } from '../../services/userService'
import { Caseload } from '../../data/manageUsersApiClient'

export default {}

declare module 'express-session' {
  // Declare that the session will potentially contain these additional fields
  interface SessionData {
    returnTo: string
  }
}

export declare global {
  namespace Express {
    interface User extends Partial<UserDetails> {
      username: string
      token: string
      userUuid?: string
      roles?: string[]
    }

    interface Request {
      verified?: boolean
      id: string
      logout(done: (err: unknown) => void): void
    }

    interface Locals {
      auditEvent?: PageViewEventDetails
      user: Express.User
      feComponents?: {
        header?: string
        footer?: string
        cssIncludes?: string[]
        jsIncludes?: string[]
        activeCaseLoad?: Caseload
        caseLoads?: Caseload[]
      }
    }
  }
}
