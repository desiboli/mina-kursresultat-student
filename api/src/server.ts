import { serve } from '@hono/node-server'
import { Hono } from 'hono'
import { requireAccessToken } from './auth.js'
import { getResult, listResultsFor } from './results.js'

const { DEX_ISSUER, DEX_JWKS_URL, DEX_CLIENT_ID } = process.env
if (!DEX_ISSUER || !DEX_JWKS_URL || !DEX_CLIENT_ID) {
  throw new Error('DEX_ISSUER, DEX_JWKS_URL och DEX_CLIENT_ID måste vara angivna.')
}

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

results.use('*', requireAccessToken(DEX_ISSUER, new URL(DEX_JWKS_URL), DEX_CLIENT_ID))
results.get('/', (c) => c.json({ results: listResultsFor(c.get('participantId')) }))
results.get('/:id', (c) => {
  const result = getResult(c.req.param('id'))
  if (!result) return c.json({ message: 'Resultatet finns inte.' })

  return c.json(result)
})

app.route('/api/results', results)
app.get('/health', (c) => c.text('OK'))

serve({ fetch: app.fetch, hostname: '0.0.0.0', port: 3000 })
