import type { NextFunction, Request, Response } from 'express'

import logger from '../../logger'
import FrontendComponentsClient from '../data/frontendComponentsClient'

export default function frontendComponents() {
  const frontendComponentsClient = new FrontendComponentsClient()
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { header, footer, meta } = await frontendComponentsClient.getComponents(
        ['header', 'footer'],
        res.locals.user.token,
      )
      res.locals.feComponents = {
        header: header.html,
        footer: footer.html,
        cssIncludes: [...header.css, ...footer.css],
        jsIncludes: [...header.javascript, ...footer.javascript],
        activeCaseLoad: meta?.activeCaseLoad
          ? { id: meta.activeCaseLoad.caseLoadId, name: meta.activeCaseLoad.description }
          : undefined,
        caseLoads: meta?.caseLoads.map(caseLoad => ({
          id: caseLoad.caseLoadId,
          name: caseLoad.description,
        })),
      }
      next()
    } catch (error) {
      logger.error(error, 'Failed to retrieve frontend components')
      next()
    }
  }
}
