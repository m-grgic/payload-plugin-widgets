import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Config, Payload, PayloadRequest } from 'payload'
import { chart, figure, source, widgetsPlugin, type Options } from '../src/index'
import { inspected, mayInspect, written } from '../src/inspect'
import { settled } from '../src/options'

// The page that lists what the plugin made of the config: where it is there, who it is for, and what it tells.

const config = () => ({
  collections: [
    { slug: 'posts', fields: [{ name: 'title', type: 'text' }, { name: 'status', type: 'select', options: ['draft', 'published'] }] },
    { slug: 'orders', fields: [{ name: 'total', type: 'number' }, { name: 'paid', type: 'checkbox' }, { name: 'secret', type: 'number' }] },
  ],
}) as unknown as Config

type Views = Record<string, { Component: string; path: string; exact?: boolean }> | undefined
const views = async (options: Options = {}, before: Config = config()) => (await widgetsPlugin(options)(before)).admin?.components?.views as Views

/** As if the server ran in production, or did not. */
const inEnv = async <T>(env: string | undefined, run: () => Promise<T>): Promise<T> => {
  const was = process.env.NODE_ENV
  const set = (value: string | undefined) => (value === undefined ? delete (process.env as Record<string, unknown>).NODE_ENV : ((process.env as Record<string, unknown>).NODE_ENV = value))
  set(env)
  try {
    return await run()
  } finally {
    set(was)
  }
}

test('the inspector is a view of the admin while developing, found by the name of the package', async () => {
  const found = await inEnv('development', () => views())
  assert.deepEqual(found?.widgets, { Component: 'payload-plugin-widgets/rsc#Inspector', path: '/widgets', exact: true })
  assert.equal((await inEnv('development', () => views({ inspector: false })))?.widgets, undefined)
  // what the project had stays, a view of its own under the same key included
  const mine = { Component: 'src/Mine.tsx#Mine', path: '/mine' }
  const kept = await inEnv('development', () => views({}, { ...config(), admin: { components: { views: { mine, widgets: mine } } } } as unknown as Config))
  assert.deepEqual(kept, { widgets: mine, mine })
})

test('in production the inspector is there only where it is asked for', async () => {
  assert.equal((await inEnv('production', () => views()))?.widgets, undefined)
  assert.equal((await inEnv('production', () => views({ inspector: false })))?.widgets, undefined)
  assert.equal((await inEnv('production', () => views({ inspector: true })))?.widgets?.path, '/widgets')
  assert.equal((await inEnv('production', () => views({ inspector: () => true })))?.widgets?.path, '/widgets')
})

test('who the inspector is for is asked on every request', async () => {
  const settings = (inspector?: Options['inspector'], env = 'development') => inEnv(env, async () => settled({ inspector }, config()))
  const someone = { user: { id: 1 } } as unknown as PayloadRequest
  const nobody = { user: null } as unknown as PayloadRequest

  // without an access of its own: whoever is signed in and may use the admin
  assert.equal(await mayInspect(await settings(true), someone, true), true)
  assert.equal(await mayInspect(await settings(true), someone, false), false)
  assert.equal(await mayInspect(await settings(true), nobody, true), false)
  assert.equal(await mayInspect(await settings(), someone, true), true)
  // nobody where it is off, however it is asked
  assert.equal(await mayInspect(await settings(false), someone, true), false)
  assert.equal(await mayInspect(await settings(undefined, 'production'), someone, true), false)

  // with one: it is asked, with the request, and what it answers holds
  const asked: unknown[] = []
  const gate = (answer: unknown) => (args: { req: PayloadRequest }) => {
    asked.push(args.req)
    return answer as boolean
  }
  assert.equal(await mayInspect(await settings(gate(true), 'production'), someone, false), true)
  assert.equal(await mayInspect(await settings(gate(false)), someone, true), false)
  assert.deepEqual(asked, [someone, someone])
  // one that throws lets nobody in
  assert.equal(await mayInspect(await settings(() => { throw new Error('no') }), someone, true), false)
})

test('the inspector tells the names of what the plugin made of the config, and nothing of the records', async () => {
  const orders = source('orders', {
    label: 'Orders', aliases: ['sales'], date: 'paidAt',
    filters: { unpaid: { where: { paid: { equals: false } } } },
    measures: { total: { sum: 'total', format: 'money' }, doubled: { label: 'Doubled', amount: { select: ['total'], of: (doc: { total: number }) => doc.total * 2, format: 'number' }, read: async () => ({ value: '' }) } },
  } as never)
  const options: Options = {
    sources: { orders } as never, timeZone: 'Europe/Zagreb', limits: { groups: 50 }, userWidgets: { kinds: ['figure'] },
    views: { funnel: { kind: 'chart', label: 'A funnel', Component: 'src/Funnel.tsx#Funnel' } },
    widgets: [
      figure(orders as never, { label: 'Unpaid', filter: 'unpaid', measure: 'total', where: { secret: { equals: 42 } } } as never),
      chart('posts', { by: 'status' }),
    ],
  }
  const settings = settled(options, config())
  const fields = (slug: string) => (config().collections ?? []).find(collection => collection.slug === slug)?.fields
  const payload = (name: string, hooks = {}) => ({
    db: { name },
    collections: Object.fromEntries(['posts', 'orders'].map(slug => [slug, { config: { slug, hooks, flattenedFields: fields(slug) } }])),
  }) as unknown as Payload

  const told = inspected(payload('postgres'), settings)
  assert.deepEqual(told.sources.map(one => [one.name, one.slug, one.declared]), [['orders', 'orders', true], ['posts', 'posts', false]])
  const [first, posts] = told.sources
  assert.deepEqual(first.says, [['aliases', ['sales']], ['date', 'paidAt']])
  assert.deepEqual(first.filters.map(one => one.name), ['unpaid'])
  assert.deepEqual(first.lists.map(one => one.name), ['latest'])
  assert.ok(first.groups.some(one => one.name === 'paid'))
  assert.ok(posts.groups.some(one => one.name === 'status'))
  // how each measure comes to its number
  const how = (from: typeof told) => Object.fromEntries(from.sources[0].measures.map(one => [one.name, one.reckoning]))
  assert.deepEqual(how(told).count, { how: 'counted' })
  assert.deepEqual(how(told).total, { how: 'database' })
  assert.deepEqual(how(told).doubled, { how: 'records' })
  assert.equal(first.measures.find(one => one.name === 'total')?.format, 'money')
  assert.deepEqual(how(inspected(payload('mongoose'), settings)).total, { how: 'records', why: { text: 'the database is not Postgres' } })
  assert.deepEqual(how(inspected(payload('postgres', { afterRead: [() => undefined] }), settings)).total, { how: 'records', why: { text: 'the collection has hooks on what is read' } })
  assert.deepEqual(how(inspected(payload('postgres'), settled({ ...options, sums: 'records' }, config()))).total, { how: 'records', why: { text: 'sums is "records"' } })

  // the widgets, by the name their source is kept under
  assert.deepEqual(told.widgets.map(one => [one.slug, one.kind, one.source]), [['unpaid', 'figure', 'orders'], ['posts-count-by-status', 'chart', 'posts']])
  assert.deepEqual(told.views, [{ name: 'funnel', kind: 'chart', label: 'A funnel', Component: 'src/Funnel.tsx#Funnel' }])
  // the options as they were settled, written as they are typed
  const said = Object.fromEntries(told.options.map(([key, value]) => [key, written(value)]))
  assert.equal(said.timeZone, "'Europe/Zagreb'")
  assert.equal(said.weekStartsOn, '1')
  assert.equal(said.currency, "'EUR'")
  assert.equal(said.sums, "'database'")
  assert.equal(said.cache, '0')
  assert.equal(said.limits, '{ records: 20000, groups: 50 }')
  assert.equal(said.userWidgets, "{ kinds: ['figure'], share: false }")
  assert.equal(said.layout, '{ range: false }')
  assert.equal(said.tools, '{ refresh: true, download: true }')
  // who may share is a function: that there is one is all that is told
  const sharing = Object.fromEntries(inspected(payload('postgres'), settled({ ...options, layout: { range: true }, userWidgets: { kinds: ['figure'], share: () => true } }, config())).options.map(([key, value]) => [key, written(value)]))
  assert.equal(sharing.userWidgets, "{ kinds: ['figure'], share: true }")
  assert.equal(sharing.layout, '{ range: true }')
  assert.ok(Array.isArray(first.columns))
  // a widget's `where` is said to be there, and not what it holds
  assert.equal(written(told.widgets[0].shows.find(([key]) => key === 'where')?.[1]), '{ … }')
  assert.ok(!JSON.stringify(told).includes('42'))
})

test('the built inspector names no export @payloadcms/ui/rsc may lack, which webpack fails a production build on', async () => {
  const { readFileSync } = await import('node:fs')
  const code = readFileSync(new URL('../src/components/Inspector.tsx', import.meta.url), 'utf8').replace(/\/\/.*$/gm, '')
  // `rsc.DefaultTemplate`, or `(rsc as …).DefaultTemplate`: a name read off the namespace is checked by webpack
  assert.doesNotMatch(code, /\brsc\b[^\n;]*?\)?\.DefaultTemplate\b/)
  assert.doesNotMatch(code, /import\s*\{[^}]*DefaultTemplate[^}]*\}\s*from\s*'@payloadcms\/ui\/rsc'/)
})
