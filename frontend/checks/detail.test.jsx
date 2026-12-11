import assert from 'node:assert/strict'
import { test } from 'node:test'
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
