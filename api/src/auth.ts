import { createMiddleware } from 'hono/factory'
import { createRemoteJWKSet, errors, jwtVerify } from 'jose'

type AuthContext = { Variables: { participantId: string } }

export function requireAccessToken(issuer: string, jwksUrl: URL, clientId: string) {
  const keys = createRemoteJWKSet(jwksUrl, { timeoutDuration: 2500 })

  return createMiddleware<AuthContext>(async (c, next) => {
    c.header('Cache-Control', 'no-store')

    const unauthorized = () => {
      c.header('WWW-Authenticate', 'Bearer')
      return c.json({ message: 'Logga in för att se dina resultat.' }, 401)
    }

    const token = c.req.header('Authorization')?.match(/^Bearer (\S+)$/i)?.[1]
    if (!token) return unauthorized()

    try {
      const { payload } = await jwtVerify(token, keys, {
        issuer,
        audience: clientId,
        algorithms: ['RS256'],
        requiredClaims: ['exp', 'iat', 'sub'],
      })

      // I Dex 2.46.1 har åtkomsttoken at_hash. ID-token från kodflödet har även c_hash.
      if (typeof payload.at_hash !== 'string' || 'c_hash' in payload) {
        return unauthorized()
      }

      const identity = payload.federated_claims as
        | { connector_id?: unknown; user_id?: unknown }
        | undefined
      if (identity?.connector_id !== 'local' || typeof identity.user_id !== 'string') {
        return unauthorized()
      }
      c.set('participantId', identity.user_id)
    } catch (error) {
      if (error instanceof errors.JWKSTimeout || error instanceof TypeError ||
          (error instanceof errors.JOSEError && error.code === 'ERR_JOSE_GENERIC')) {
        return c.json({ message: 'Inloggningen kan inte kontrolleras just nu. Försök igen.' }, 503)
      }
      if (error instanceof errors.JOSEError) return unauthorized()
      throw error
    }

    await next()
  })
}
