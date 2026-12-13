import assert from 'node:assert/strict'
import { after, before, describe, test } from 'node:test'
import { startTestApi } from './support.js'

// Testdata från api/src/results.ts. Varje ägare är userID för samma konto i dex/config.yaml.
const results = [
  { id: 'resultat-01', ownerId: 'deltagare-01', grade: 'VG', feedbackStart: 'Du jämförde lika stora grusprov' },
  { id: 'resultat-02', ownerId: 'deltagare-02', grade: 'G', feedbackStart: 'Du fick bort grus och ljus sand' },
  { id: 'resultat-03', ownerId: 'deltagare-03', grade: 'G', feedbackStart: 'Du märkte proverna tydligt' },
  { id: 'resultat-04', ownerId: 'deltagare-04', grade: 'VG', feedbackStart: 'Du vaskade om sanden' },
  { id: 'resultat-05', ownerId: 'deltagare-05', grade: 'IG', feedbackStart: 'Du visade hur du förberedde grusprovet' },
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
