import { readSecretFromEnv } from '../env-file'

// TigerGraph 4.x / Savanna (checked against docs.tigergraph.com and pyTigerGraph, 2026-10-30):
// token:  POST {host}/gsql/v1/tokens  {"secret", "graph", "lifetime"} -> {"token"} (sometimes under "results")
// data:   {host}/restpp/...  with  Authorization: Bearer <token>; Savanna serves both on port 443.

/** Tokens are asked for a week; a 401 before that just fetches a new one. */
const TOKEN_LIFETIME_SECONDS = 7 * 24 * 60 * 60

type TigerGraphConfig = { host: string; graph: string; secret: string }

let cachedToken: { value: string; forHost: string } | null = null

function readConfig(): TigerGraphConfig | null {
  const host = readSecretFromEnv('TIGERGRAPH_HOST')?.replace(/\/+$/, '')
  const graph = readSecretFromEnv('TIGERGRAPH_GRAPH') ?? 'PatchyGuides'
  const secret = readSecretFromEnv('TIGERGRAPH_SECRET')
  if (!host || !secret) return null
  return { host: host.startsWith('http') ? host : `https://${host}`, graph, secret }
}

export function isTigerGraphConfigured(): boolean {
  return readConfig() !== null
}

export function tigerGraphName(): string {
  return readConfig()?.graph ?? 'PatchyGuides'
}

/** TigerGraph errors come back as 200s with {"error": true, "message"} as often as HTTP errors. */
async function readJson(response: Response, what: string): Promise<Record<string, unknown>> {
  const body = (await response.json().catch(() => null)) as Record<string, unknown> | null
  if (!response.ok || !body || body.error === true) {
    const message = typeof body?.message === 'string' ? body.message : response.statusText
    throw new Error(`TigerGraph ${what} failed (${response.status}): ${message}`)
  }
  return body
}

async function requestToken(config: TigerGraphConfig, timeoutMs: number): Promise<string> {
  const response = await fetch(`${config.host}/gsql/v1/tokens`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ secret: config.secret, graph: config.graph, lifetime: String(TOKEN_LIFETIME_SECONDS) }),
    signal: AbortSignal.timeout(timeoutMs)
  })
  const body = await readJson(response, 'sign-in')
  const holder = (body.results && typeof body.results === 'object' ? body.results : body) as { token?: unknown }
  if (typeof holder.token !== 'string') throw new Error('TigerGraph sign-in sent back no token.')
  cachedToken = { value: holder.token, forHost: config.host }
  return holder.token
}

/** Calls a RESTPP endpoint with the cached token, signing in again once if it was rejected. */
async function restpp(path: string, init: { method: 'GET' | 'POST'; body?: unknown }, timeoutMs: number): Promise<Record<string, unknown>> {
  const config = readConfig()
  if (!config) throw new Error('TigerGraph is not set up (TIGERGRAPH_HOST / TIGERGRAPH_SECRET).')

  const send = async (token: string): Promise<Response> =>
    fetch(`${config.host}/restpp${path}`, {
      method: init.method,
      headers: { Authorization: `Bearer ${token}`, ...(init.body ? { 'Content-Type': 'application/json' } : {}) },
      body: init.body ? JSON.stringify(init.body) : undefined,
      signal: AbortSignal.timeout(timeoutMs)
    })

  const token = cachedToken?.forHost === config.host ? cachedToken.value : await requestToken(config, timeoutMs)
  let response = await send(token)
  if (response.status === 401 || response.status === 403) response = await send(await requestToken(config, timeoutMs))
  return readJson(response, path.split('?')[0])
}

/** Inserts or updates vertices and edges (RESTPP upsert format). */
export async function upsertToGraph(
  payload: { vertices?: Record<string, unknown>; edges?: Record<string, unknown> },
  timeoutMs = 8000
): Promise<void> {
  await restpp(`/graph/${encodeURIComponent(tigerGraphName())}`, { method: 'POST', body: payload }, timeoutMs)
}

/** Runs an installed query; list values repeat the parameter (words=a&words=b). Returns the PRINTed results. */
export async function runInstalledQuery(
  query: string,
  params: Record<string, string | string[]>,
  timeoutMs: number
): Promise<Record<string, unknown>[]> {
  const search = new URLSearchParams()
  for (const [name, value] of Object.entries(params)) {
    for (const item of Array.isArray(value) ? value : [value]) search.append(name, item)
  }
  const body = await restpp(`/query/${encodeURIComponent(tigerGraphName())}/${query}?${search}`, { method: 'GET' }, timeoutMs)
  return Array.isArray(body.results) ? (body.results as Record<string, unknown>[]) : []
}

/** Startup check for the Logs tab: signs in and pings the graph's REST server. */
export async function checkTigerGraph(): Promise<string> {
  const config = readConfig()
  if (!config) throw new Error('not set up')
  await requestToken(config, 8000)
  await restpp('/echo', { method: 'GET' }, 8000)
  return `${config.host.replace(/^https?:\/\//, '')} · graph ${config.graph}`
}
