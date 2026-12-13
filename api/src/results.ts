type CourseResult = {
  id: string
  ownerId: string
  courseName: string
  grade: 'IG' | 'G' | 'VG'
  publishedOn: string
  detailPublishedOn?: string
  feedback: string
}

// Syntetiska resultat. ownerId motsvarar userID för det förberedda kontot i Dex.
const results: readonly CourseResult[] = [
  {
    id: 'resultat-01',
    ownerId: 'deltagare-01',
    courseName: 'Gräva guld',
    grade: 'VG',
    publishedOn: '2026-11-13',
    feedback: 'Du jämförde lika stora grusprov från bäckkrökens insida och från en spricka i berget. Dina anteckningar visar hur du upprepade provtagningen och vad som fick dig att välja nästa provplats.',
  },
  {
    id: 'resultat-02',
    ownerId: 'deltagare-02',
    courseName: 'Gräva guld',
    grade: 'G',
    publishedOn: '2026-11-13',
    feedback: 'Du fick bort grus och ljus sand med jämna rörelser och hittade fina guldkorn i pannan. Prova att skölja bort mindre mängder sand åt gången när bara bottenskiktet är kvar.',
  },
  {
    id: 'resultat-03',
    ownerId: 'deltagare-03',
    courseName: 'Gräva guld',
    grade: 'G',
    publishedOn: '2026-11-12',
    detailPublishedOn: 'okänt',
    feedback: 'Du märkte proverna tydligt och kunde koppla varje vaskning till rätt plats i bäcken. Anteckna gärna hur mycket grus du tog nästa gång, så blir proverna lättare att jämföra.',
  },
  {
    id: 'resultat-04',
    ownerId: 'deltagare-04',
    courseName: 'Gräva guld',
    grade: 'VG',
    publishedOn: '2026-11-12',
    feedback: 'Du vaskade om sanden du hade sköljt bort och hittade små guldkorn som följt med ut. Sedan sänkte du tempot i sista sköljningen och visade med ett nytt prov att färre korn försvann. Din jämförelse av de två försöken gick lätt att följa. Du sparade det bortsköljda materialet från varje omgång för sig och visade hur du räknade kornen vid kontrollvaskningen.',
  },
  {
    id: 'resultat-05',
    ownerId: 'deltagare-05',
    courseName: 'Gräva guld',
    grade: 'IG',
    publishedOn: '2026-11-14',
    feedback: 'Du visade hur du förberedde grusprovet. För att visa att du behärskar vaskningen behöver du göra klart provet och visa vilket material som blev kvar i pannan.',
  },
]

export function listResultsFor(participantId: string) {
  return results
    .filter((result) => result.ownerId === participantId)
    .map(({ id, courseName, grade, publishedOn, ownerId, feedback }) =>
      ({ id, courseName, grade, publishedOn, ownerId, feedback }))
}

export function getResult(id: string, participantId: string) {
  const result = results.find((result) => result.id === id && result.ownerId === participantId)
  if (!result) return undefined

  const { courseName, grade, publishedOn, detailPublishedOn, feedback } = result
  return { id, courseName, grade, publishedOn: detailPublishedOn ?? publishedOn, feedback }
}
