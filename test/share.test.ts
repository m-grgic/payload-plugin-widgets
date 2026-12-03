import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { CollectionConfig, Config, PayloadRequest } from 'payload'
import { widgetsPlugin } from '../src/index'
import { layoutFor } from '../src/layout'
import { KEY, type Settings } from '../src/options'
import { mayShare, sameData, SHARED, sharedAs, sharedFor, sharedOne } from '../src/share'

// A widget set up in the drawer and shared: kept in a collection the plugin adds only where it is told who may
// share, and on the dashboard of whoever it is shared with, where they may have such a widget at all.

type Doc = Record<string, unknown>
const fields = [{ name: 'title', type: 'text' }, { name: 'total', type: 'number' }]
const orders = { slug: 'orders', fields }

const built = (userWidgets?: unknown) => widgetsPlugin({ ...(userWidgets === undefined ? {} : { userWidgets }) } as never)({ collections: [orders] } as unknown as Config) as Config | Promise<Config>

/** A Payload whose shared widgets are `docs`, asked by `user`. */
const asked = async (config: Config, docs: Doc[], user: Doc | null = { id: 1, collection: 'users', role: 'admin' }) => {
  const calls: Doc[] = []
  const payload = {
    config: { ...config, routes: { admin: '/admin', api: '/api' } },
    collections: { orders: { config: { slug: 'orders', fields, flattenedFields: fields, access: { read: () => true }, hooks: {} } } },
    logger: { warn: () => {}, info: () => {}, error: () => {} },
    find: (args: Doc) => (calls.push(args), Promise.resolve({ docs })),
    findByID: (args: Doc) => (calls.push(args), Promise.resolve(docs.find(doc => doc.id === args.id) ?? null)),
  }
  const req = { payload, user, headers: new Headers() } as unknown as PayloadRequest
  return { req, calls, settings: (config.custom as Record<string, Settings>)[KEY] }
}

const admin = ({ req }: { req: PayloadRequest }) => (req.user as Doc | null)?.role === 'admin'

test('nothing is added where nobody is said to share', async () => {
  const config = await built()
  assert.deepEqual(config.collections?.map(collection => collection.slug), ['orders'])
  assert.ok(!config.admin?.dashboard?.widgets?.some(widget => widget.slug === 'shared'))
  const { req, settings, calls } = await asked(config, [{ id: 1, kind: 'figure', data: { source: 'orders' } }])
  assert.equal(await mayShare(settings, req), false)
  assert.deepEqual(await sharedFor(settings, req), [])
  assert.equal(calls.length, 0)
})

test('with `share` there is a collection of them, written by who may share and read by whom they are shared with', async () => {
  const config = await built({ share: { access: admin, with: ({ req }: { req: PayloadRequest }) => (req.user as Doc).role !== 'guest' } })
  const shared = config.collections?.find(collection => collection.slug === SHARED) as CollectionConfig
  assert.ok(shared)
  assert.ok(config.admin?.dashboard?.widgets?.some(widget => widget.slug === 'shared'))
  const as = (user: Doc | null) => ({ req: { user } }) as never
  for (const action of ['create', 'update', 'delete'] as const) {
    assert.equal(await shared.access?.[action]?.(as({ role: 'admin' })), true)
    assert.equal(await shared.access?.[action]?.(as({ role: 'editor' })), false)
    assert.equal(await shared.access?.[action]?.(as(null)), false)
  }
  assert.equal(await shared.access?.read?.(as({ role: 'editor' })), true)
  assert.equal(await shared.access?.read?.(as({ role: 'guest' })), false)
  assert.equal(await shared.access?.read?.(as(null)), false)
  // who shared it is whoever asked, whatever was sent; and stays who it was
  const stamp = shared.hooks?.beforeChange?.[0] as (args: Doc) => Doc
  assert.equal(stamp({ data: { by: 'users:9' }, operation: 'create', req: { user: { id: 1, collection: 'users' } } }).by, 'users:1')
  assert.equal(stamp({ data: { by: 'users:9' }, operation: 'update', req: { user: { id: 2, collection: 'users' } }, originalDoc: { by: 'users:1' } }).by, 'users:1')
  // what is kept is an object, and not a long one
  const data = shared.fields.find(field => 'name' in field && field.name === 'data') as { validate: (value: unknown) => unknown }
  assert.equal(data.validate({ source: 'orders' }), true)
  assert.notEqual(data.validate('orders'), true)
  assert.notEqual(data.validate({ note: 'x'.repeat(9000) }), true)
  // a project that has a collection called that is told
  assert.throws(() => widgetsPlugin({ userWidgets: { share: admin } } as never)({ collections: [orders, { slug: SHARED, fields: [] }] } as unknown as Config), /widgets-shared/)
})

test('a shared widget is read as whoever looks, and is on the dashboard they start with', async () => {
  const config = await built({ share: admin, sources: ['orders'] })
  const docs = [
    { id: 7, label: 'Orders', kind: 'figure', data: { source: 'orders' }, by: 'users:1' },
    { id: 8, label: 'Chart', kind: 'chart', data: { total: 1, source: 'orders' }, by: 'users:2' },
    // what is not a widget is passed over: of no kind there is, with nothing it was set to, of a source they may not have one of
    { id: 9, label: 'Odd', kind: 'own', data: { source: 'orders' } },
    { id: 10, label: 'Odd', kind: 'figure', data: 'orders' },
    { id: 11, label: 'Elsewhere', kind: 'records', data: { source: 'users' } },
  ]
  const { req, settings, calls } = await asked(config, docs)
  assert.deepEqual((await sharedFor(settings, req)).map(shared => shared.id), [7, 8, 11])
  // asked once a request, with the access of whoever asks
  await sharedFor(settings, req)
  assert.equal(calls.length, 1)
  assert.equal(calls[0].overrideAccess, false)
  assert.equal(calls[0].user, req.user)
  assert.equal((await sharedOne(settings, req, 8))?.kind, 'chart')
  assert.equal((await sharedOne(settings, req, { id: 7 }))?.label, 'Orders')
  assert.equal(await sharedOne(settings, req, 9), undefined)
  assert.equal(await sharedOne(settings, req, undefined), undefined)

  const laid = await layoutFor(settings, req)
  assert.deepEqual(laid.map(item => [item.widgetSlug, item.width, (item.data as Doc | undefined)?.shared]), [
    ['shared', 'x-small', 7], ['shared', 'medium', 8], ['collections', 'full', undefined],
  ])

  // the one somebody shared is found again by what it was set to, whatever order it was kept in; not another's
  assert.equal((await sharedAs(settings, req, 'figure', { source: 'orders' }))?.id, 7)
  assert.equal(await sharedAs(settings, req, 'chart', { source: 'orders', total: 1 }), undefined)
  assert.ok(sameData({ a: 1, b: { c: [1, 2], d: null } }, { b: { c: [1, 2] }, a: 1 }))
  assert.ok(!sameData({ a: 1 }, { a: 2 }))
  assert.equal(await mayShare(settings, req), true)
  const editor = await asked(config, docs, { id: 2, collection: 'users', role: 'editor' })
  assert.equal(await mayShare(editor.settings, editor.req), false)
  assert.equal((await sharedAs(editor.settings, editor.req, 'chart', { source: 'orders', total: 1 }))?.id, 8)
})

test('where the widgets of the drawer are for nobody, so are the shared ones', async () => {
  const config = await built({ share: admin, access: () => false })
  const { req, settings } = await asked(config, [{ id: 7, label: 'Orders', kind: 'figure', data: { source: 'orders' } }])
  assert.deepEqual((await layoutFor(settings, req)).map(item => item.widgetSlug), ['collections'])
})
