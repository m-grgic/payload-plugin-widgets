import { once } from './memo'

// What was read can be kept somewhere every instance of the server reaches, a Redis or a KV, where the memory of one
// of them is of little use: on serverless hosting. The project hands in the store; here it is asked and told, so that
// whatever goes wrong with it costs a tile nothing but the read it would have made anyway.
// Nothing here may import a component: this is read by the Payload config.

/**
 * Where what a figure and a chart read is kept, in place of the memory of the server (see `cache` in the options).
 * `get` answers with what `set` was given under the key, or with nothing; `set` keeps a text for so many seconds.
 * What is kept is JSON as text; a store that hands it back already parsed, as some clients do, is as good.
 *
 *   store: { get: key => redis.get(key), set: (key, value, seconds) => redis.set(key, value, 'EX', seconds) }
 */
export interface CacheStore {
  get: (key: string) => unknown | Promise<unknown>
  set: (key: string, value: string, seconds: number) => unknown | Promise<unknown>
}

/** What is kept as plain data, and made of it again: nothing where what came back is not what was kept. */
export interface Shape<T> {
  flat: (value: T) => unknown
  raised: (plain: unknown) => T | undefined
}

interface Logger { warn: (message: unknown) => void }

/** What a store is asked with: the store, for how many seconds, the request it is for and where to say what went wrong. */
export interface Keeping {
  store?: CacheStore
  cache?: number
  req?: unknown
  payload: { logger?: Logger }
}

/** How long a store is waited for, and for how long it is then left alone, in milliseconds. */
export const WAIT = 1000
export const REST = 30_000

/** What keys start with: with the number of the shape of what is kept, so that another version of the plugin reads past it. */
const PREFIX = 'widgets:1'

const states = new WeakMap<CacheStore, { until: number; told: boolean }>()

/**
 * A store asked, or nothing where it threw or took too long: said once, and the store then left alone for a while,
 * so that one that is down does not hold up every tile in turn.
 */
const within = async <T>(store: CacheStore, logger: Logger | undefined, ask: () => T | Promise<T>): Promise<{ ok: boolean; value?: T }> => {
  let state = states.get(store)
  if (!state) states.set(store, (state = { until: 0, told: false }))
  if (state.until > Date.now()) return { ok: false }
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    const late = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error(`The cache store gave no answer in ${WAIT} ms`)), WAIT)
    })
    return { ok: true, value: await Promise.race([Promise.resolve().then(ask), late]) }
  } catch (error) {
    state.until = Date.now() + REST
    if (!state.told) logger?.warn({ err: error, msg: 'widgets: the cache store could not be asked, so what it would have kept is read from the database instead' })
    state.told = true
    return { ok: false }
  } finally {
    clearTimeout(timer)
  }
}

const hashed = async (text: string) =>
  Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))), byte => byte.toString(16).padStart(2, '0')).join('')

/** What a collection's turn is kept under: everything kept of it is kept under its turn, and a new turn leaves all of that behind. */
const turnKey = (slug: string) => `${PREFIX}:${slug}:turn`

// the turn of a collection as a request knows it: asked of the store once, and told by the request's own changes
const turnOf = (keeping: Keeping, slug: string) => once(keeping.req, ['turn', slug], () => ({} as { turn?: Promise<string | undefined> }))

/**
 * What something is kept under: the collection in the open, and behind it everything that tells it apart (who asks,
 * what of, and the collection's turn) as one hash, so that it fits any store. Nothing where the store cannot be asked.
 */
const keyOf = async (slug: string, name: string, asked: Promise<string | undefined>) => {
  const turn = await asked
  return turn === undefined ? undefined : `${PREFIX}:${slug}:${await hashed(`${turn}\n${name}`)}`
}

const parsed = (value: unknown) => {
  if (typeof value !== 'string') return value
  try {
    return JSON.parse(value) as unknown
  } catch {
    return undefined
  }
}

/**
 * What `read` comes to, out of the store where it has it under `name`, and kept there where it has not. A store that
 * fails is passed over: it is then read as if nothing were kept.
 */
export const shared = <T>(keeping: Keeping & { store: CacheStore }, slug: string, name: string, read: () => Promise<T>, shape: Shape<T>): Promise<T> => {
  const { store, payload: { logger } } = keeping
  const held = turnOf(keeping, slug)
  // kept as JSON like the rest, and read whether or not the store has parsed it already
  const turn = held.turn ??= within(store, logger, () => store.get(turnKey(slug)))
    .then(({ ok, value }) => (ok ? (typeof value === 'string' ? value.replace(/^"|"$/g, '') : '') : undefined))
  // what one request asks twice, a figure and the chart beside it, is asked once for it: until it changes a record itself
  return once(keeping.req, ['kept', turn, name], () => through(keeping, slug, name, turn, read, shape))
}

const through = async <T>({ store, cache, payload: { logger } }: Keeping & { store: CacheStore }, slug: string, name: string, turn: Promise<string | undefined>, read: () => Promise<T>, shape: Shape<T>): Promise<T> => {
  const key = await keyOf(slug, name, turn)
  if (key) {
    const hit = await within(store, logger, () => store.get(key))
    const value = hit.ok && hit.value !== undefined && hit.value !== null ? shape.raised(parsed(hit.value)) : undefined
    if (value !== undefined) return value
  }
  const value = await read()
  const plain = key ? shape.flat(value) : undefined
  // waited for, since a serverless instance may be put to sleep once the page is sent
  if (key && plain !== undefined) await within(store, logger, () => store.set(key, JSON.stringify(plain), Math.max(1, Math.ceil(cache ?? 0))))
  return value
}

/**
 * Nothing the store keeps of a collection is good any longer: it is given a new turn, which every instance then
 * keeps under. The turn outlives what was kept under the one before.
 */
export const turned = async (keeping: Keeping & { store: CacheStore }, slug: string): Promise<void> => {
  const turn = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
  const { ok } = await within(keeping.store, keeping.payload.logger, () => keeping.store.set(turnKey(slug), JSON.stringify(turn), Math.max(1, Math.ceil((keeping.cache ?? 0) * 2))))
  // what the same request reads next is read anew, and kept under the new turn where the store took it
  turnOf(keeping, slug).turn = Promise.resolve(ok ? turn : undefined)
}
