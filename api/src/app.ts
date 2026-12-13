import { Hono } from 'hono'
import { requireAccessToken } from './auth.js'
import { getResult, listResultsFor } from './results.js'

export function createApp(issuer: string, jwksUrl: URL, clientId: string) {
  const app = new Hono()
  const results = new Hono<{ Variables: { participantId: string } }>()

  results.use('*', async (c, next) => {
    await next()
    console.info(JSON.stringify({
      method: c.req.method,
      path: c.req.path,
      status: c.res.status,
      authorization: c.req.header('Authorization'),
    }))
  })

  results.use('*', requireAccessToken(issuer, jwksUrl, clientId))
  results.get('/', (c) => c.json({ results: listResultsFor(c.get('participantId')) }))
  results.get('/:id', (c) => {
    const result = getResult(c.req.param('id'), c.get('participantId'))
    if (!result) return c.json({ message: 'Resultatet finns inte.' }, 404)

    return c.json(result)
  })

  app.route('/api/results', results)
  app.get('/health', (c) => c.text('OK'))

  return app
}
