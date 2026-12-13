import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { Detail } from '../src/results'

test('Resultatvyn visar kursnamn och återkoppling', () => {
  const result = {
    id: 'resultat-test',
    courseName: 'Testkurs',
    grade: 'IG',
    publishedOn: '2026-11-13',
    feedback: 'Gör en ny kontroll av huvudflödet.',
  }

  const html = renderToStaticMarkup(<Detail result={result} />)

  assert.match(html, /Testkurs/)
  assert.match(html, /Gör en ny kontroll av huvudflödet/)
})

// Fiktivt resultat med samma värden som resultat-05 i api/src/results.ts. Datumet är giltigt,
// så att testet inte kraschar på grund av F5.
const igResult = {
  id: 'resultat-05',
  courseName: 'Gräva guld',
  grade: 'IG',
  publishedOn: '2026-11-14',
  feedback: 'Du visade hur du förberedde grusprovet. För att visa att du behärskar vaskningen behöver du göra klart provet och visa vilket material som blev kvar i pannan.',
}

// Läser bara betyget i fältet Betyg, så att kontrollen inte träffar annan text på sidan.
function gradeField(html) {
  const field = html.match(/<dt>Betyg<\/dt><dd><span class="([^"]*)">([^<]*)<\/span><\/dd>/)
  assert.ok(field, 'detaljvyn ska ha fältet Betyg')
  return { text: field[2], classes: field[1].split(' ').filter(Boolean) }
}

describe('F2: detaljvyn visar betyget som API:t skickar', () => {
  for (const grade of ['IG', 'G', 'VG']) {
    test(`betyget ${grade} visas som ${grade}`, () => {
      const html = renderToStaticMarkup(<Detail result={{ ...igResult, grade }} />)
      const shown = gradeField(html)

      assert.equal(shown.text, grade)
      assert.equal(
        shown.classes.includes('grade--ig'),
        grade === 'IG',
        grade === 'IG' ? 'IG ska vara utmärkt med grade--ig' : `${grade} ska inte vara utmärkt som IG`,
      )
    })
  }
})
