import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

// Underlag från webbläsarens nätverksvy, som rutinen i ARBETSSATT.md beskriver.
export type Underlag = {
  request: { method: string; url: string; headers: Record<string, string> }
  response: { status: number; headers: Record<string, string>; body: unknown }
}

const masked = '[MASKERAD]'
const credentialHeaders = new Set(['authorization', 'cookie', 'set-cookie'])
// Fält i svaret vars värden inte är personuppgifter och behövs vid felsökning. Alla andra värden
// byts ut, så att ett nytt fält i API:t är maskerat tills någon har bedömt det.
const safeFields = new Set(['courseName', 'publishedOn', 'message'])
const jwt = /eyJ[\w-]+\.[\w-]+\.[\w-]+/g

const maskTokens = (text: string) => text.replace(jwt, masked)

// Namnen behålls. För Authorization behålls också schemat, så att det syns vilken sorts token som skickades.
function maskHeaders(headers: Record<string, string>) {
  return Object.fromEntries(Object.entries(headers).map(([name, value]) => {
    if (!credentialHeaders.has(name.toLowerCase())) return [name, maskTokens(value)]
    const scheme = name.toLowerCase() === 'authorization' ? value.match(/^\S+\s+(?=\S)/)?.[0] ?? '' : ''
    return [name, `${scheme}${masked}`]
  }))
}

// Sökvägen behåller sina delar, men allt efter /api/results/ är ett resultat-id.
function maskUrl(url: string) {
  const parsed = new URL(url)
  const [, api, results, ...ids] = parsed.pathname.split('/')
  if (api === 'api' && results === 'results' && ids.length > 0) {
    parsed.pathname = ['', api, results, ...ids.map((id) => id && masked)].join('/')
  }
  for (const name of new Set(parsed.searchParams.keys())) parsed.searchParams.set(name, masked)
  if (parsed.hash) parsed.hash = masked
  return parsed.href
}

function maskBody(value: unknown, field?: string): unknown {
  if (Array.isArray(value)) return value.map((item) => maskBody(item, field))
  if (typeof value === 'object' && value !== null) {
    return Object.fromEntries(Object.entries(value).map(([name, inner]) => [name, maskBody(inner, name)]))
  }
  if (value === null || typeof value === 'boolean') return value
  if (field !== undefined && safeFields.has(field)) return typeof value === 'string' ? maskTokens(value) : value
  return masked
}

export function rensaUnderlag(underlag: Underlag): Underlag {
  const { request, response } = underlag
  return {
    request: { method: request.method, url: maskUrl(request.url), headers: maskHeaders(request.headers) },
    response: { status: response.status, headers: maskHeaders(response.headers), body: maskBody(response.body) },
  }
}

// Körs bara när filen startas direkt: node dist/underlag.js < underlag.json
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const underlag = JSON.parse(readFileSync(0, 'utf8')) as Underlag
  process.stdout.write(`${JSON.stringify(rensaUnderlag(underlag), null, 2)}\n`)
}
