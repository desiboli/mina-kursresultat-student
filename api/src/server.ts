import { serve } from '@hono/node-server'
import { createApp } from './app.js'

const { DEX_ISSUER, DEX_JWKS_URL, DEX_CLIENT_ID } = process.env
if (!DEX_ISSUER || !DEX_JWKS_URL || !DEX_CLIENT_ID) {
  throw new Error('DEX_ISSUER, DEX_JWKS_URL och DEX_CLIENT_ID måste vara angivna.')
}

const app = createApp(DEX_ISSUER, new URL(DEX_JWKS_URL), DEX_CLIENT_ID)

serve({ fetch: app.fetch, hostname: '0.0.0.0', port: 3000 })
