import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { after, before, describe, test } from 'node:test'
import { startTestApi } from './support.js'

// Fiktiva anrop som deltagare 05 i dex/config.yaml. Rutinen i ARBETSSATT.md gäller när ett anrop
// ger ett oväntat svar, så alla tre statuskoderna finns med. Namnet är påhittat.
const student = { userId: 'deltagare-05', name: 'Deltagare 05' }
const requests = [
  { name: 'översikten, 200', path: '/api/results', token: student, status: 200, personalData: ['[ANVÄNDAR-ID]', '[BETYG]', '[RESULTAT-ID]', '[ÅTERKOPPLING]'] },
  { name: 'eget resultat, 200', path: '/api/results/resultat-05', token: student, status: 200, personalData: ['[BETYG]', '[RESULTAT-ID]', '[ÅTERKOPPLING]'] },
  { name: 'resultat som inte finns, 404', path: '/api/results/resultat-99', token: student, status: 404, personalData: [] },
  { name: 'token som har gått ut, 401', path: '/api/results', token: { ...student, expired: true }, status: 401, personalData: [] },
]
const tokenMarkers = ['[TOKEN-PAYLOAD]', '[TOKEN-SIGNATUR]', '[TOKEN]']

// Rensningssteget som rutinen ska peka på. Så länge det saknas gäller ARBETSSATT.md rad 3,
// "Behåll alla fält", och underlaget lämnar teamet oförändrat.
async function loadCleaningStep() {
  try {
    const { rensaUnderlag } = await import('../dist/underlag.js')
    return { clean: rensaUnderlag, source: 'dist/underlag.js' }
  } catch (error) {
    if (error?.code !== 'ERR_MODULE_NOT_FOUND' || !String(error.message).includes('underlag.js')) throw error
    return { clean: (underlag) => structuredClone(underlag), source: 'dagens rutin: behåll alla fält' }
  }
}

function fieldNames(value) {
  if (Array.isArray(value)) return value.flatMap(fieldNames)
  if (typeof value !== 'object' || value === null) return []
  return Object.entries(value).flatMap(([key, inner]) => [key, ...fieldNames(inner).map((name) => `${key}.${name}`)])
}

const datesIn = (body) => (Array.isArray(body.results) ? body.results : [body])
  .filter((result) => 'publishedOn' in result).map((result) => result.publishedOn)

let api
let step

before(async () => {
  api = await startTestApi()
  step = await loadCleaningStep()
  assert.equal(typeof step.clean, 'function', 'rensaUnderlag ska vara en funktion')
})

after(async () => {
  await api.stop()
})

describe('F4: underlag som lämnar teamet innehåller ingen token och inga personuppgifter', () => {
  for (const request of requests) {
    describe(request.name, () => {
      let raw
      let cleaned
      let findLeaks

      before(async () => {
        ({ underlag: raw, findLeaks } = await api.underlagFor(request.path, request.token))
        // Testdatat ska återge fyndet: det råa underlaget innehåller token och personuppgifterna.
        assert.equal(raw.response.status, request.status, 'oväntad status i testdatat')
        const expected = [...tokenMarkers, ...request.personalData]
        assert.deepEqual(expected.filter((marker) => !findLeaks(raw).includes(marker)), [],
          'det råa underlaget ska innehålla alla skyddsvärda värden')
        cleaned = await step.clean(structuredClone(raw))
      })

      test('ingen del av token finns kvar', (t) => {
        t.diagnostic(`rensningssteg: ${step.source}`)
        const leaks = findLeaks(cleaned).filter((marker) => marker.startsWith('[TOKEN'))
        assert.deepEqual(leaks, [], 'token eller delar av den ska inte finnas i underlaget')
        const header = Object.entries(cleaned.request.headers).find(([name]) => name.toLowerCase() === 'authorization')
        assert.ok(header && header[1].length > 0, 'Authorization ska finnas kvar med ett maskerat värde')
      })

      test('inga personuppgifter finns kvar', () => {
        const leaks = findLeaks(cleaned).filter((marker) => !marker.startsWith('[TOKEN'))
        assert.deepEqual(leaks, [], 'id, namn, betyg och återkoppling ska vara utbytta')
      })

      test('underlaget går fortfarande att felsöka med', () => {
        assert.equal(cleaned.request.method, raw.request.method, 'metoden ska finnas kvar')
        assert.equal(cleaned.response.status, raw.response.status, 'statusen ska finnas kvar')
        const segments = (underlag) => new URL(underlag.request.url).pathname.split('/').length
        assert.equal(segments(cleaned), segments(raw), 'adressen ska ha samma delar')
        const headerNames = (headers) => Object.keys(headers).map((name) => name.toLowerCase()).sort()
        assert.deepEqual(headerNames(cleaned.request.headers), headerNames(raw.request.headers), 'anropshuvudenas namn ska finnas kvar')
        assert.deepEqual(headerNames(cleaned.response.headers), headerNames(raw.response.headers), 'svarshuvudenas namn ska finnas kvar')
        assert.deepEqual(fieldNames(cleaned.response.body), fieldNames(raw.response.body), 'svarets fältnamn ska finnas kvar')
        for (const date of datesIn(cleaned.response.body)) {
          assert.match(date, /^\d{4}-\d{2}-\d{2}$/, 'datumet ska ha kvar formatet ÅÅÅÅ-MM-DD')
        }
      })
    })
  }
})

// Rensningssteget har två skydd för token: Authorization maskeras alltid, och en JWT maskeras var den
// än står. Varje testfall prövar ett skydd utan hjälp av det andra.
describe('F4: rensningssteget maskerar token med båda sina skydd', () => {
  test('Authorization maskeras även när token inte är en JWT', async () => {
    const { underlag } = await api.underlagFor('/api/results/resultat-05', student)
    const opaqueToken = `F4-PROV-${randomUUID()}`
    underlag.request.headers.authorization = `Bearer ${opaqueToken}`
    const cleaned = await step.clean(underlag)
    assert.ok(!JSON.stringify(cleaned).includes(opaqueToken), 'token i Authorization ska vara maskerad')
  })

  test('en JWT maskeras även i ett annat huvud än Authorization', async () => {
    const { underlag, findLeaks } = await api.underlagFor('/api/results/resultat-05', student)
    const { authorization, ...otherHeaders } = underlag.request.headers
    underlag.request.headers = { ...otherHeaders, 'x-debug-token': authorization.replace(/^Bearer /, '') }
    const cleaned = await step.clean(underlag)
    const leaks = findLeaks(cleaned).filter((marker) => marker.startsWith('[TOKEN'))
    assert.deepEqual(leaks, [], 'en JWT i ett annat huvud ska vara maskerad')
  })
})
