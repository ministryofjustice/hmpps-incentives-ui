import type { NextFunction, Request, Response } from 'express'
import nock from 'nock'

import config from '../config'
import { mockFrontendComponentResponse } from '../testData/frontendComponents'
import frontendComponents from './frontendComponents'

describe('Frontend components middleware', () => {
  const fakeApiClient = nock(config.apis.frontendComponents.url)
  const frontendComponentsMiddleware = frontendComponents()
  const userToken = 'user-token'

  afterEach(() => {
    nock.cleanAll()
  })

  it.each([
    { scenario: 'a null active caseload from response', activeCaseload: null },
    {
      scenario: 'a returned active caseload from response',
      activeCaseload: {
        caseLoadId: 'MDI',
        description: 'Moorland (HMP & YOI)',
        type: 'INST',
        caseloadFunction: 'GENERAL',
        currentlyActive: true,
      },
    },
  ])('should load frontend components for $scenario', async ({ activeCaseload }) => {
    fakeApiClient
      .get('/components')
      .query({ component: ['header', 'footer'] })
      .matchHeader('authorization', `Bearer ${userToken}`)
      .reply(
        200,
        mockFrontendComponentResponse(
          {
            header: {
              html: 'header html',
              css: ['/header.css'],
              javascript: ['/header.js'],
            },
            footer: {
              html: 'footer html',
              css: ['/footer.css', '/footer-2.css'],
              javascript: ['/footer.js'],
            },
          },
          activeCaseload,
        ),
      )

    const req = {} as Request
    const res = { locals: { user: { token: userToken } } } as Response
    const next: NextFunction = jest.fn()
    await frontendComponentsMiddleware(req, res, next)

    expect(next).toHaveBeenCalledWith()
    expect(res.locals.feComponents).toEqual({
      header: 'header html',
      footer: 'footer html',
      cssIncludes: ['/header.css', '/footer.css', '/footer-2.css'],
      jsIncludes: ['/header.js', '/footer.js'],
      activeCaseLoad:
        activeCaseload == null
          ? undefined
          : {
              id: 'MDI',
              name: 'Moorland (HMP & YOI)',
            },
      caseLoads: [
        {
          id: 'MDI',
          name: 'Moorland (HMP & YOI)',
        },
      ],
    })
  })

  it('should call next request handler even if frontend components failed to load', async () => {
    fakeApiClient
      .get('/components')
      .query({ component: ['header', 'footer'] })
      .matchHeader('authorization', `Bearer ${userToken}`)
      .reply(401, { status: 401, userMessage: 'Unauthorized', developerMessage: 'Unauthorized' })

    const req = {} as Request
    const res = { locals: { user: { token: userToken } } } as Response
    const next: NextFunction = jest.fn()
    await frontendComponentsMiddleware(req, res, next)

    expect(next).toHaveBeenCalledWith()
    expect(res.locals.feComponents).toBeUndefined()
  })
})
