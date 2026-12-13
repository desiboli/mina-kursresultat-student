import { createServer } from 'node:http'
import { mock } from 'node:test'
import { exportJWK, generateKeyPair, SignJWT } from 'jose'
import { createApp } from '../dist/app.js'

// Testerna kör API:t med den riktiga inloggningskontrollen. En lokal nyckelserver ersätter Dex,
// och testets tokens har samma påståenden som åtkomsttoken från Dex 2.46.1.
const issuer = 'http://dex.test/dex'
const clientId = 'mina-kursresultat'
const keyId = 'test'

export async function startTestApi() {
  const { publicKey, privateKey } = await generateKeyPair('RS256')
  const keys = JSON.stringify({
    keys: [{ ...(await exportJWK(publicKey)), kid: keyId, alg: 'RS256', use: 'sig' }],
  })

  const keyServer = createServer((request, response) => {
    response.writeHead(200, { 'Content-Type': 'application/json' }).end(keys)
  })
  await new Promise((resolve) => keyServer.listen(0, '127.0.0.1', resolve))
  const { port } = keyServer.address()

  // API:t loggar Authorization-huvudet. Loggen stängs av så att inga tokens hamnar i testutdata.
  const log = mock.method(console, 'info', () => {})
  const app = createApp(issuer, new URL(`http://127.0.0.1:${port}/keys`), clientId)

  // I Dex är sub en kodad sträng och inte kontots userID. Testets sub skiljer sig därför från
  // user_id, så att testet misslyckas om ägaren skulle tas från sub.
  function tokenFor(userId) {
    return new SignJWT({ at_hash: 'test', federated_claims: { connector_id: 'local', user_id: userId } })
      .setProtectedHeader({ alg: 'RS256', kid: keyId })
      .setIssuer(issuer)
      .setAudience(clientId)
      .setSubject(Buffer.from(userId).toString('base64url'))
      .setIssuedAt()
      .setExpirationTime('5m')
      .sign(privateKey)
  }

  // Testerna får bara status och svar. Token lämnar aldrig den här funktionen.
  async function get(path, userId) {
    const headers = userId === undefined ? {} : { Authorization: `Bearer ${await tokenFor(userId)}` }
    const response = await app.request(path, { headers })
    const isJson = response.headers.get('Content-Type')?.includes('application/json')
    return { status: response.status, body: isJson ? await response.json() : await response.text() }
  }

  async function stop() {
    log.mock.restore()
    keyServer.closeAllConnections()
    await new Promise((resolve, reject) => keyServer.close((error) => error ? reject(error) : resolve()))
  }

  return { get, stop }
}
