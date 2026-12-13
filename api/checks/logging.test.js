import assert from 'node:assert/strict'
import { after, before, describe, test } from 'node:test'
import { logMethods, startTestApi } from './support.js'

// Fiktiva anrop mot testdata från api/src/results.ts. deltagare-01 äger resultat-01, resultat-02
// tillhör en annan deltagare och resultat-99 finns inte. Status är den som API:t ska fortsätta ge.
const requests = [
  {
    name: 'översikten med giltig token',
    path: '/api/results',
    authorization: { kind: 'valid', userId: 'deltagare-01' },
    status: 200,
  },
  {
    name: 'eget resultat med giltig token',
    path: '/api/results/resultat-01',
    authorization: { kind: 'valid', userId: 'deltagare-01' },
    status: 200,
  },
  {
    name: 'någon annans resultat med giltig token',
    path: '/api/results/resultat-02',
    authorization: { kind: 'valid', userId: 'deltagare-01' },
    status: 404,
  },
  {
    name: 'resultat som inte finns med giltig token',
    path: '/api/results/resultat-99',
    authorization: { kind: 'valid', userId: 'deltagare-01' },
    status: 404,
  },
  {
    name: 'token som har gått ut',
    path: '/api/results',
    authorization: { kind: 'expired' },
    status: 401,
  },
  {
    name: 'token utan federated_claims',
    path: '/api/results',
    authorization: { kind: 'withoutFederatedClaims' },
    status: 401,
  },
  {
    name: 'token signerad med en annan nyckel',
    path: '/api/results',
    authorization: { kind: 'otherKey' },
    status: 401,
  },
  {
    name: 'värde som inte är en JWT',
    path: '/api/results/resultat-01',
    authorization: { kind: 'notJwt' },
    status: 401,
  },
  {
    name: 'anrop utan Authorization-huvud',
    path: '/api/results/resultat-01',
    authorization: undefined,
    status: 401,
  },
]

const originalLogMethods = Object.fromEntries(logMethods.map((method) => [method, console[method]]))
let api

before(async () => {
  api = await startTestApi()
})

after(async () => {
  await api.stop()
  for (const method of logMethods) {
    assert.equal(console[method], originalLogMethods[method], `console.${method} ska vara återställd efter testerna`)
  }
})

describe('F3: API-loggen innehåller aldrig studentens token', () => {
  for (const request of requests) {
    describe(request.name, () => {
      if (request.authorization !== undefined) {
        // support.js har redan bytt ut token, dess payload och dess signatur mot markörer.
        test('loggen innehåller inte token', async () => {
          const { log } = await api.requestWithLog(request.path, request.authorization)
          const leaks = log.filter((line) => line.includes('[TOKEN'))
          assert.deepEqual(leaks, [], 'token eller delar av den ska inte finnas i loggen')
        })
      }

      test(`loggen visar GET, sökvägen och ${request.status}`, async () => {
        const { log } = await api.requestWithLog(request.path, request.authorization)
        assert.equal(log.length, 1, 'anropet ska ge exakt en loggrad')
        const { method, path, status } = JSON.parse(log[0])
        assert.deepEqual({ method, path, status }, { method: 'GET', path: request.path, status: request.status })
      })
    })
  }
})
