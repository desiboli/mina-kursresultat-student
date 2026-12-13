import assert from 'node:assert/strict'
import { after, before, describe, test } from 'node:test'
import { startTestApi } from './support.js'

// Testdata från api/src/results.ts. Varje ägare är userID för samma konto i dex/config.yaml.
// publishedOn är publiceringsdatumet som översikten visar.
const results = [
  { id: 'resultat-01', ownerId: 'deltagare-01', grade: 'VG', publishedOn: '2026-11-13', feedbackStart: 'Du jämförde lika stora grusprov' },
  { id: 'resultat-02', ownerId: 'deltagare-02', grade: 'G', publishedOn: '2026-11-13', feedbackStart: 'Du fick bort grus och ljus sand' },
  { id: 'resultat-03', ownerId: 'deltagare-03', grade: 'G', publishedOn: '2026-11-12', feedbackStart: 'Du märkte proverna tydligt' },
  { id: 'resultat-04', ownerId: 'deltagare-04', grade: 'VG', publishedOn: '2026-11-12', feedbackStart: 'Du vaskade om sanden' },
  { id: 'resultat-05', ownerId: 'deltagare-05', grade: 'IG', publishedOn: '2026-11-14', feedbackStart: 'Du visade hur du förberedde grusprovet' },
]
const students = results.map((result) => result.ownerId)
const courseName = 'Gräva guld'
const missingId = 'resultat-99'
const resultFields = ['courseName', 'grade', 'publishedOn', 'feedback']

const originalInfo = console.info
let api

before(async () => {
  api = await startTestApi()
})

after(async () => {
  await api.stop()
  assert.equal(console.info, originalInfo, 'console.info ska vara återställd efter testerna')
})

function assertNoResultFields(body) {
  if (typeof body !== 'object' || body === null) return
  assert.deepEqual(resultFields.filter((field) => field in body), [], 'svaret ska inte ha resultatfält')
}

describe('F1: en student kan bara läsa sina egna resultat', () => {
  for (const student of students) {
    describe(student, () => {
      for (const result of results) {
        const path = `/api/results/${result.id}`

        if (result.ownerId === student) {
          test(`${student} får läsa sitt eget ${result.id}`, async () => {
            const { status, body } = await api.get(path, student)
            assert.equal(status, 200)
            assert.deepEqual(
              { id: body.id, courseName: body.courseName, grade: body.grade },
              { id: result.id, courseName, grade: result.grade },
            )
            assert.ok(String(body.feedback).startsWith(result.feedbackStart), 'återkopplingen ska höra till resultatet')
          })
          continue
        }

        test(`${student} och ${result.id}: svaret är 404`, async () => {
          const { status } = await api.get(path, student)
          assert.equal(status, 404)
        })

        test(`${student} och ${result.id}: inga resultatdata i svaret`, async () => {
          const { body } = await api.get(path, student)
          assert.ok(!JSON.stringify(body).includes(result.feedbackStart), 'svaret ska inte innehålla återkopplingen')
          assertNoResultFields(body)
        })

        test(`${student} och ${result.id}: samma svar som ${missingId}`, async () => {
          const forbidden = await api.get(path, student)
          const missing = await api.get(`/api/results/${missingId}`, student)
          assert.deepEqual(forbidden, missing)
        })
      }
    })
  }
})

describe('F8: ett resultat som inte finns ger 404', () => {
  test(`${missingId} ger 404`, async () => {
    const { status } = await api.get(`/api/results/${missingId}`, 'deltagare-01')
    assert.equal(status, 404)
  })

  test(`${missingId} ger inget som liknar ett resultat`, async () => {
    const { body } = await api.get(`/api/results/${missingId}`, 'deltagare-01')
    assertNoResultFields(body)
  })
})

// Detaljvyn formaterar datumet med new Date (frontend/src/results.tsx:8). Ett värde som inte är
// ett verkligt kalenderdatum på formen ÅÅÅÅ-MM-DD får vyn att krascha.
function isCalendarDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(value)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

describe('F5: detaljvyn får samma giltiga publiceringsdatum som översikten', () => {
  for (const result of results) {
    const path = `/api/results/${result.id}`

    test(`${result.ownerId} och ${result.id}: publiceringsdatumet är ${result.publishedOn}`, async () => {
      const { status, body } = await api.get(path, result.ownerId)
      assert.equal(status, 200)
      assert.equal(body.publishedOn, result.publishedOn)
    })

    test(`${result.ownerId} och ${result.id}: publiceringsdatumet är ett giltigt datum`, async () => {
      const { body } = await api.get(path, result.ownerId)
      assert.ok(
        isCalendarDate(body.publishedOn),
        `publiceringsdatumet ska vara ett datum på formen ÅÅÅÅ-MM-DD, inte ${JSON.stringify(body.publishedOn)}`,
      )
    })

    test(`${result.ownerId} och ${result.id}: samma publiceringsdatum som i översikten`, async () => {
      const detail = await api.get(path, result.ownerId)
      const overview = await api.get('/api/results', result.ownerId)
      assert.equal(overview.status, 200)
      const listed = overview.body.results.find(({ id }) => id === result.id)
      assert.ok(listed, `översikten ska innehålla ${result.id}`)
      assert.equal(detail.body.publishedOn, listed.publishedOn)
    })
  }
})

describe('Oförändrat beteende', () => {
  test('ett anrop utan token ger 401', async () => {
    const { status } = await api.get('/api/results/resultat-01')
    assert.equal(status, 401)
  })

  for (const result of results) {
    test(`översikten för ${result.ownerId} innehåller bara ${result.id}`, async () => {
      const { status, body } = await api.get('/api/results', result.ownerId)
      assert.equal(status, 200)
      assert.deepEqual(body.results.map(({ id }) => id), [result.id])
    })
  }
})
