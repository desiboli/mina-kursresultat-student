import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ApiError, getResult, getResults, type ResultDetail, type ResultSummary } from './api'

const dateFormat = new Intl.DateTimeFormat('sv-SE', { dateStyle: 'long' })

function PublishedDate({ date }: { date: string }) {
  return <time dateTime={date}>{dateFormat.format(new Date(date))}</time>
}

function Grade({ grade }: { grade: ResultSummary['grade'] }) {
  return <span className={`grade ${grade === 'IG' ? 'grade--ig' : ''}`}>{grade}</span>
}

function Summary({ result, token }: { result: ResultSummary; token: string }) {
  const navigate = useNavigate()

  function openResult() {
    void getResult(result.id, token, AbortSignal.timeout(8000)).catch(() => {})
    void navigate(`/resultat/${encodeURIComponent(result.id)}`)
  }

  return (
    <li className="summary-card" onClick={openResult}>
      <div className="summary-course">
        <span className="document-icon" aria-hidden="true" />
        <h2>{result.courseName}</h2>
      </div>
      <dl className="result-meta">
        <div><dt>Betyg</dt><dd><Grade grade={result.grade} /></dd></div>
        <div><dt>Publicerat</dt><dd><PublishedDate date={result.publishedOn} /></dd></div>
      </dl>
      <span className="summary-arrow" aria-hidden="true">→</span>
    </li>
  )
}

export function Detail({ result }: { result: ResultDetail }) {
  return (
    <article className="detail-card">
      <div className="detail-heading">
        <span className="document-icon" aria-hidden="true" />
        <h1>{result.courseName}</h1>
        <dl className="result-meta">
          <div><dt>Betyg</dt><dd><Grade grade={result.grade === 'IG' ? 'G' : result.grade} /></dd></div>
          <div><dt>Publicerat</dt><dd><PublishedDate date={result.publishedOn} /></dd></div>
        </dl>
      </div>
      <section className="feedback">
        <h2>Lärarens återkoppling</h2>
        <p>{result.feedback}</p>
      </section>
    </article>
  )
}

type Page =
  | { status: 'loading' }
  | { status: 'list'; results: ResultSummary[] }
  | { status: 'detail'; result: ResultDetail }
  | { status: 'missing' }
  | { status: 'error' }

export function Results({ token }: { token: string }) {
  const { id } = useParams()
  const [page, setPage] = useState<Page>(id === undefined
    ? { status: 'list', results: [] }
    : { status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const request = new AbortController()
    const load = async () => {
      try {
        const loaded: Page = id === undefined
          ? { status: 'list', ...(await getResults(token, request.signal)) }
          : { status: 'detail', result: await getResult(id, token, request.signal) }
        if (!request.signal.aborted) setPage(loaded)
      } catch (error) {
        if (request.signal.aborted) return
        const missing = error instanceof ApiError &&
          (error.status === 404 || (id !== undefined && error.status === 503))
        setPage({ status: missing ? 'missing' : 'error' })
      }
    }

    void load()
    return () => request.abort()
  }, [id, token, attempt])

  const retry = () => {
    setPage({ status: 'loading' })
    setAttempt((current) => current + 1)
  }

  return (
    <>
      {id === undefined ? (
        <div className="page-heading">
          <h1>Mina kursresultat</h1>
          <p>Här hittar du dina publicerade resultat.</p>
        </div>
      ) : (
        <Link className="back-link" to="/">← Till alla kursresultat</Link>
      )}

      {page.status === 'loading' && <p role="status" className="panel">Hämtar kursresultat …</p>}
      {page.status === 'missing' && <p role="status" className="panel">Resultatet finns inte.</p>}
      {page.status === 'error' && (
        <div className="panel">
          <p role="alert">Det gick inte att hämta kursresultatet.</p>
          <button className="button button--secondary" onClick={retry}>Försök igen</button>
        </div>
      )}
      {page.status === 'list' && (page.results.length > 0 ? (
        <ul className="results-list">
          {page.results.map((result) => <Summary key={result.id} result={result} token={token} />)}
        </ul>
      ) : (
        <p className="panel">Du har inga publicerade resultat än.</p>
      ))}
      {page.status === 'detail' && <Detail result={page.result} />}
    </>
  )
}
