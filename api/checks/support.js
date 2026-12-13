import { randomUUID } from 'node:crypto'
import { createServer } from 'node:http'
import { mock } from 'node:test'
import { format } from 'node:util'
import { exportJWK, generateKeyPair, SignJWT } from 'jose'
import { createApp } from '../dist/app.js'

// Testerna kör API:t med den riktiga inloggningskontrollen. En lokal nyckelserver ersätter Dex,
// och testets tokens har samma påståenden som åtkomsttoken från Dex 2.46.1.
const issuer = 'http://dex.test/dex'
const clientId = 'mina-kursresultat'
const keyId = 'test'
export const logMethods = ['debug', 'info', 'log', 'warn', 'error']

export async function startTestApi() {
  const { publicKey, privateKey } = await generateKeyPair('RS256')
  // En nyckel som Dex inte har. Token som signeras med den ska avvisas.
  const { privateKey: otherPrivateKey } = await generateKeyPair('RS256')
  const keys = JSON.stringify({
    keys: [{ ...(await exportJWK(publicKey)), kid: keyId, alg: 'RS256', use: 'sig' }],
  })

  const keyServer = createServer((request, response) => {
    response.writeHead(200, { 'Content-Type': 'application/json' }).end(keys)
  })
  await new Promise((resolve) => keyServer.listen(0, '127.0.0.1', resolve))
  const { port } = keyServer.address()

  // Loggen stängs av så att inga tokens hamnar i testutdata, inte heller om API:t skulle logga dem.
  // Det som skrivs sparas, så att F3-testet kan läsa loggen efter maskering.
  const written = []
  const logs = logMethods.map((method) =>
    mock.method(console, method, (...args) => { written.push(format(...args)) }))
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

  // Token som inloggningskontrollen ska avvisa med 401. Bara F3-testet använder dem.
  function rejectedTokenFor(kind) {
    if (!['expired', 'withoutFederatedClaims', 'otherKey'].includes(kind)) {
      throw new Error(`Okänd sorts token: ${kind}`)
    }
    const userId = 'deltagare-01'
    // Som en token från Dex utan scopet federated:id. Namn och e-post är påhittade.
    const claims = kind === 'withoutFederatedClaims'
      ? { at_hash: 'test', name: 'Testdeltagare', email: 'testdeltagare@example.test', email_verified: true }
      : { at_hash: 'test', federated_claims: { connector_id: 'local', user_id: userId } }
    const issuedAt = Math.floor(Date.now() / 1000) - (kind === 'expired' ? 60 * 60 : 0)
    return new SignJWT(claims)
      .setProtectedHeader({ alg: 'RS256', kid: keyId })
      .setIssuer(issuer)
      .setAudience(clientId)
      .setSubject(Buffer.from(userId).toString('base64url'))
      .setIssuedAt(issuedAt)
      .setExpirationTime(issuedAt + 5 * 60)
      .sign(kind === 'otherKey' ? otherPrivateKey : privateKey)
  }

  // Bygger Authorization-huvudet och listar de delar av det som inte får synas i loggen,
  // med den markör som ersätter varje del.
  async function authorizationFor({ kind, userId }) {
    if (kind === 'notJwt') {
      const value = `F3-PROV-${randomUUID()}`
      return { header: `Bearer ${value}`, secrets: [['[TOKEN]', value]] }
    }
    const token = kind === 'valid' ? await tokenFor(userId) : await rejectedTokenFor(kind)
    const [, payload, signature] = token.split('.')
    return {
      header: `Bearer ${token}`,
      secrets: [['[TOKEN]', token], ['[TOKEN-PAYLOAD]', payload], ['[TOKEN-SIGNATUR]', signature]],
    }
  }

  // Ger status och de loggrader som anropet skrev. Token byts ut mot markörer innan raderna
  // lämnar funktionen, så att ingen token hamnar i testutdata, inte heller när ett test misslyckas.
  async function requestWithLog(path, authorization) {
    const { header, secrets } = authorization === undefined
      ? { header: undefined, secrets: [] }
      : await authorizationFor(authorization)
    const start = written.length
    const response = await app.request(path, { headers: header === undefined ? {} : { Authorization: header } })
    const log = written.slice(start).map((line) =>
      secrets.reduce((masked, [marker, secret]) => masked.replaceAll(secret, marker), line))
    return { status: response.status, log }
  }

  // Testerna får bara status och svar. Token lämnar aldrig den här funktionen.
  async function get(path, userId) {
    const headers = userId === undefined ? {} : { Authorization: `Bearer ${await tokenFor(userId)}` }
    const response = await app.request(path, { headers })
    const isJson = response.headers.get('Content-Type')?.includes('application/json')
    return { status: response.status, body: isJson ? await response.json() : await response.text() }
  }

  // Som en åtkomsttoken från Dex med scopen openid, profile och federated:id: den har både name och
  // federated_claims. Namnet är påhittat. Bara F4-testet använder den.
  function dexLikeTokenFor({ userId, name, expired }) {
    const issuedAt = Math.floor(Date.now() / 1000) - (expired ? 60 * 60 : 0)
    return new SignJWT({ at_hash: 'test', name, federated_claims: { connector_id: 'local', user_id: userId } })
      .setProtectedHeader({ alg: 'RS256', kid: keyId })
      .setIssuer(issuer)
      .setAudience(clientId)
      .setSubject(Buffer.from(userId).toString('base64url'))
      .setIssuedAt(issuedAt)
      .setExpirationTime(issuedAt + 5 * 60)
      .sign(privateKey)
  }

  // Bygger underlaget som ARBETSSATT.md beskriver: adressen, anropshuvudena och hela svaret, med alla
  // fält kvar. Underlaget innehåller den råa token och lämnar funktionen bara för att testet ska kunna
  // skicka det till rensningssteget. findLeaks svarar med markörer, aldrig med de skyddsvärda värdena,
  // så att inget av dem hamnar i testutdata, inte heller när ett test misslyckas.
  async function underlagFor(path, { userId, name, expired = false }) {
    const token = await dexLikeTokenFor({ userId, name, expired })
    const [, payload, signature] = token.split('.')
    const url = `http://localhost:5173${path}`
    const requestHeaders = {
      accept: '*/*',
      authorization: `Bearer ${token}`,
      'sec-ch-ua-mobile': '?0',
      'user-agent': 'Mozilla/5.0 (fiktiv testwebbläsare)',
    }
    const response = await app.request(path, { headers: requestHeaders })
    const body = await response.json()
    const underlag = {
      request: { method: 'GET', url, headers: requestHeaders },
      response: { status: response.status, headers: Object.fromEntries(response.headers), body },
    }

    // Resultatens id, ägare, betyg och återkoppling hämtas ur det råa svaret.
    const resultsInBody = Array.isArray(body.results) ? body.results : 'id' in body ? [body] : []
    const secrets = [
      ['[TOKEN]', token], ['[TOKEN-PAYLOAD]', payload], ['[TOKEN-SIGNATUR]', signature],
      ['[ANVÄNDAR-ID]', userId], ['[NAMN]', name],
    ]
    for (const result of resultsInBody) {
      secrets.push(['[RESULTAT-ID]', result.id], ['[ÅTERKOPPLING]', result.feedback])
      if (result.ownerId !== undefined) secrets.push(['[ANVÄNDAR-ID]', result.ownerId])
    }
    // Betyget är bara två tecken. Det räknas som läckt när fältet grade har kvar det riktiga värdet.
    const grades = resultsInBody.map((result) => JSON.stringify({ grade: result.grade }).slice(1, -1))

    function findLeaks(value) {
      const text = JSON.stringify(value)
      const found = secrets.filter(([, secret]) => text.includes(secret)).map(([marker]) => marker)
      if (grades.some((grade) => text.includes(grade))) found.push('[BETYG]')
      return [...new Set(found)].sort()
    }

    return { underlag, findLeaks }
  }

  async function stop() {
    for (const log of logs) log.mock.restore()
    keyServer.closeAllConnections()
    await new Promise((resolve, reject) => keyServer.close((error) => error ? reject(error) : resolve()))
  }

  return { get, requestWithLog, underlagFor, stop }
}
