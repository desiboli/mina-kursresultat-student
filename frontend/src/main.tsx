import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Link, Route, Routes, useLocation, useNavigate } from 'react-router'
import type { User } from 'oidc-client-ts'
import '@fontsource-variable/inter'
import { auth, callbackPath } from './auth'
import { Results } from './results'
import './style.css'

async function restoreSession() {
  const isCallback = window.location.pathname === callbackPath
  try {
    const user = isCallback ? await auth.signinRedirectCallback() : await auth.getUser()
    if (!user || user.expired) return { user: null, message: '' }

    return { user, message: '' }
  } catch {
    return { user: null, message: 'Det gick inte att slutföra inloggningen. Försök igen.' }
  } finally {
    if (isCallback) window.history.replaceState(null, '', '/')
  }
}

function Header({ children }: { children?: ReactNode }) {
  return (
    <header className="site-header">
      <div className="shell header-inner">
        <Link className="brand" to="/">
          <span className="brand-mark" aria-hidden="true" />
          Mina kursresultat
        </Link>
        {children}
      </div>
    </header>
  )
}

function Login({ message, onSignIn }: { message: string; onSignIn: () => Promise<void> }) {
  const [starting, setStarting] = useState(false)

  async function begin() {
    setStarting(true)
    await onSignIn()
    setStarting(false)
  }

  return (
    <main className="shell main login-main">
      <section className="login-card">
        <div className="login-content">
          <h1>Logga in</h1>
          <p>Se dina publicerade kursresultat och läs lärarens återkoppling.</p>
          {message && <p className="notice" role="alert">{message}</p>}
          <button className="button button--primary" onClick={begin} disabled={starting}>
            {starting ? 'Öppnar inloggningen …' : 'Logga in'}
            <span aria-hidden="true">→</span>
          </button>
        </div>
        <div className="login-art" aria-hidden="true">
          <div className="paper"><span /><span /><span /></div>
        </div>
      </section>
    </main>
  )
}

function App({ initialUser, initialMessage }: { initialUser: User | null; initialMessage: string }) {
  const [user, setUser] = useState(initialUser)
  const [message, setMessage] = useState(initialMessage)
  const navigate = useNavigate()
  const { pathname } = useLocation()

  const expireSession = useCallback(() => {
    setUser(null)
    setMessage('Din inloggning har gått ut. Logga in igen för att fortsätta.')
    void auth.removeUser().catch(() => {})
  }, [])

  useEffect(() => auth.events.addAccessTokenExpired(expireSession), [expireSession])

  async function signIn() {
    setMessage('')
    try {
      await auth.signinRedirect()
    } catch {
      setMessage('Det gick inte att öppna inloggningen. Försök igen.')
    }
  }

  async function signOut() {
    try {
      await auth.removeUser()
      setUser(null)
      setMessage('')
      void navigate('/', { replace: true })
    } catch {
      setMessage('Det gick inte att logga ut. Försök igen.')
    }
  }

  if (!user) {
    return <><Header /><Login message={message} onSignIn={signIn} /></>
  }

  const results = <Results key={pathname} token={user.access_token} />

  return (
    <>
      <Header>
        <div className="account">
          <span className="account-name">{user.profile.name}</span>
          <button className="button button--secondary" onClick={signOut}>Logga ut</button>
        </div>
      </Header>
      <main className="shell main">
        {message && <p className="notice" role="alert">{message}</p>}
        <Routes>
          <Route path="/" element={results} />
          <Route path="/resultat/:id" element={results} />
          <Route path="*" element={<div className="panel"><h1>Sidan finns inte</h1><Link to="/">Till kursresultaten</Link></div>} />
        </Routes>
      </main>
    </>
  )
}

const root = createRoot(document.getElementById('root')!)
root.render(<main className="shell main"><p role="status">Kontrollerar inloggningen …</p></main>)
void restoreSession().then(({ user, message }) => {
  root.render(<BrowserRouter><App initialUser={user} initialMessage={message} /></BrowserRouter>)
})
