import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Config, Field } from 'payload'
import { chart, figure, list, source, widget, widgetsPlugin, type Layout } from '../src/index'
import { settled } from '../src/options'

const config = () => ({
  collections: [
    { slug: 'posts', fields: [{ name: 'title', type: 'text' }, { name: 'status', type: 'select', options: ['draft', 'published'] }] },
    { slug: 'orders', fields: [{ name: 'total', type: 'number' }, { name: 'paid', type: 'checkbox' }] },
  ],
}) as unknown as Config

const dashboard = (built: Config) => built.admin?.dashboard as { widgets: { slug: string; Component: string; fields?: { name: string }[] }[]; defaultLayout: unknown }

test('without anything declared it adds a figure, a list and a chart to set up, and changes nothing else', async () => {
  const plugin = widgetsPlugin()
  assert.equal((plugin as { order?: number }).order, 100)
  const before = config()
  const built = await plugin(before)
  assert.deepEqual(built.collections, before.collections)
  const { widgets, defaultLayout } = dashboard(built)
  assert.deepEqual(widgets.map(widget => widget.slug).sort(), ['chart', 'figure', 'records'])
  assert.equal(typeof defaultLayout, 'function')
})

test('its components are found by the name of the package', async () => {
  const built = await widgetsPlugin({ widgets: [figure('all-posts', 'posts', { label: 'Posts' })] })(config())
  const paths = dashboard(built).widgets.map(widget => widget.Component)
  assert.equal(paths.length, 4)
  for (const path of paths) assert.match(path, /^payload-plugin-widgets\/rsc#\w+$/)
})

test('a ready-made widget comes before the ones to set up, and keeps what a dashboard already had', async () => {
  const mine = { slug: 'mine', Component: 'src/Mine.tsx#Mine' }
  const built = await widgetsPlugin({ widgets: [figure('all-posts', 'posts', { label: 'Posts' }), list('latest', 'posts', { label: 'Latest' })] })(
    { ...config(), admin: { dashboard: { widgets: [mine] } } } as unknown as Config)
  assert.deepEqual(dashboard(built).widgets.map(widget => widget.slug).slice(0, 3), ['mine', 'all-posts', 'latest'])
})

test('a view of the project is told to the import map, and offered in the drawer', async () => {
  const views = { donut: { kind: 'chart' as const, label: 'A donut', Component: 'src/Donut.tsx#Donut' } }
  const built = await widgetsPlugin({ views, widgets: [chart('by-status', 'posts', { label: 'By status', as: 'donut' })] })(config())
  assert.deepEqual(built.admin?.dependencies?.['widgets-view-donut'], { path: 'src/Donut.tsx#Donut', type: 'component' })
  // the settings are in groups without a name, which keep what is stored flat
  const drawn = dashboard(built).widgets.find(widget => widget.slug === 'chart')?.fields?.flatMap((field): Field[] => ('fields' in field ? field.fields as Field[] : [field as Field])).find(field => 'name' in field && field.name === 'as') as unknown as { options: { value: string }[] }
  assert.deepEqual(drawn.options.map(option => option.value), ['bars', 'columns', 'line', 'area', 'share', 'donut'])
})

test('a widget set up with what is not there stops the config from being built, and says what was meant', () => {
  const build = (widget: Record<string, unknown>, of = 'posts') => () => widgetsPlugin({ widgets: [figure('wrong', of, widget as never)] })(config())
  assert.throws(build({ label: 'x' }, 'post'), /"wrong".*Did you mean "posts"\?/s)
  assert.throws(build({ label: 'x', as: 'progres' }), /cannot be drawn as "progres".*Did you mean "progress"\?/s)
  assert.throws(build({ label: 'x', as: 'progress' }), /Progress is towards a goal/)
  assert.throws(build({ label: 'x', compare: 'previous' }), /nothing before this to compare/)
  assert.doesNotThrow(build({ label: 'x', as: 'progress', goal: 10, period: 'month', compare: 'previous' }))
})

test('a declared source checks the names a widget picks from it', () => {
  const orders = source('orders', {
    label: 'Orders',
    filters: { unpaid: { where: { paid: { equals: false } } } },
    measures: { total: { sum: 'total', format: 'money' } },
  } as never)
  const build = (show: object) => () => widgetsPlugin({ sources: { orders }, widgets: [figure('f', orders as never, { label: 'x', ...show } as never)] })(config())
  assert.doesNotThrow(build({ filter: 'unpaid', measure: 'total' }))
  assert.throws(build({ filter: 'unpayd' }), /Did you mean "unpaid"\?/)
  assert.throws(build({ measure: 'totl' }), /Did you mean "total"\?/)
})

test('a collection left out is no source', () => {
  assert.throws(() => widgetsPlugin({ sources: { orders: false }, widgets: [figure('f', 'orders', { label: 'x' })] })(config()), /"f"/)
  assert.throws(() => widgetsPlugin({ discover: false, widgets: [figure('f', 'posts', { label: 'x' })] })(config()), /"f"/)
})

test('where the database does not add up for the widgets, that is said once as Payload starts', async () => {
  const built = await widgetsPlugin()(config())
  const start = async (name: string) => {
    const said: Record<string, unknown[]> = { info: [], warn: [], error: [] }
    const logger = Object.fromEntries(Object.keys(said).map(level => [level, (message: unknown) => said[level].push(message)]))
    const collections = Object.fromEntries((built.collections ?? []).map(collection => [collection.slug, { config: { ...collection, flattenedFields: collection.fields } }]))
    await built.onInit?.({ db: { name }, logger, collections } as never)
    return said
  }
  const mongo = await start('mongoose')
  assert.equal(mongo.info.length, 1)
  assert.match(String(mongo.info[0]), /mongoose.*at most 20000/)
  assert.deepEqual(await start('postgres'), { info: [], warn: [], error: [] })
})

test('the starting dashboard is laid out as the widgets and the layout say', async () => {
  const req = { user: { id: 1 }, payload: { collections: { posts: { config: { access: { read: () => true } } } } } } as never
  const widgets = [
    list('latest', 'posts', { label: 'Latest' }),
    figure('all-posts', 'posts', { label: 'Posts', width: 'small' }),
    widget('shortcuts', { label: 'Shortcuts', Component: 'src/Shortcuts.tsx#Shortcuts', width: 'full' }),
  ]
  const laid = async (layout?: Layout) => {
    const built = await widgetsPlugin({ widgets, ...(layout ? { layout } : {}) })(config())
    const instances = await (dashboard(built).defaultLayout as (args: { req: never }) => Promise<{ widgetSlug: string; width: string }[]>)({ req })
    return instances.map(({ widgetSlug, width }) => `${widgetSlug}:${width}`)
  }
  // figures first, the one list without a width of its own takes the row, and Payload's cards close it
  assert.deepEqual(await laid(), ['all-posts:small', 'latest:full', 'shortcuts:full', 'collections:full'])
  assert.deepEqual(await laid({ order: 'given', collections: false }), ['latest:full', 'all-posts:small', 'shortcuts:full'])
  assert.deepEqual(await laid({ arrange: all => all.filter(({ widgetSlug }) => widgetSlug === 'latest') }), ['latest:full'])
  // a figure given more than a figure's widest can be dragged that far
  const built = await widgetsPlugin({ widgets: [figure('wide', 'posts', { label: 'Posts', width: 'full' })] })(config())
  assert.equal((dashboard(built).widgets[0] as unknown as { maxWidth: string }).maxWidth, 'full')
})

test('a number is written the way its format says', () => {
  const { format } = settled({}, { collections: [] } as unknown as Config)
  const said = (value: number, style: Parameters<typeof format>[1]) => format(value, style, 'en-GB').replace(/ | /g, ' ')
  assert.equal(said(12_300, 'compact'), '12.3k')
  assert.equal(said(42, 'percent'), '42%')
  assert.equal(said(0.425, 'share'), '42.5%')
  assert.equal(said(150, 'duration'), '2h 30m')
  assert.equal(said(45, 'duration'), '45m')
  assert.equal(said(120, 'duration'), '2h')
  assert.equal(said(12.25, { unit: 'kg' }), '12.3 kg')
  assert.equal(said(12.25, { unit: 'kg', digits: 0 }), '12 kg')
})

test('a widget set up under a name its source had before reads the source of today', async () => {
  const { renamed } = await import('../src/options')
  const sources = { sales: source('orders', { aliases: ['orders-old'] }) }
  assert.deepEqual(
    renamed(sources, { source: 'orders-old', measure: 'orders-old.count', title: 'orders-old', by: 'time' }),
    { source: 'sales', measure: 'sales.count', title: 'orders-old', by: 'time' },
  )
  const kept = { source: 'elsewhere', measure: 'elsewhere.count' }
  assert.equal(renamed(sources, kept), kept)
})

test('a widget without a slug or a label is called after what it shows', async () => {
  const orders = source('orders', {
    label: 'Orders',
    filters: { unpaid: { label: 'Unpaid', where: { paid: { equals: false } } } },
    measures: { total: { sum: 'total', label: 'Total' } },
    groups: { paid: 'Paid' },
  })
  const widgets = [
    figure(orders, { filter: 'unpaid', measure: 'total', period: 'month' }),
    figure('posts'),
    figure(orders, { measure: { avg: 'total' } }),
    list('posts'),
    chart(orders, { measure: 'total', by: 'paid' }),
    chart('posts', { slug: 'posts-over-time', label: 'Posts written' }),
    // the slug first, as before 0.7
    figure('all-posts', 'posts', { label: 'Posts' }),
  ]
  assert.deepEqual(widgets.map(one => one.slug), [
    'orders-total-unpaid-month', 'posts-count', 'orders-avg-total', 'posts-list', 'orders-total-by-paid', 'posts-over-time', 'all-posts',
  ])
  const built = await widgetsPlugin({ sources: { orders }, widgets })(config())
  const labels = Object.fromEntries((dashboard(built).widgets as unknown as { slug: string; label: unknown }[]).map(one => [one.slug, one.label]))
  assert.equal(labels['orders-total-unpaid-month'], 'Orders · unpaid · total')
  assert.equal(labels['posts-count'], 'Posts')
  assert.equal(labels['orders-total-by-paid'], 'Orders · total · by paid')
  assert.equal(labels['posts-over-time'], 'Posts written')

  // in every language of the admin where the words are translated
  const hr = await widgetsPlugin({ sources: { orders }, widgets: [figure(orders, { filter: 'unpaid' })], i18n: { translations: { hr: { Orders: 'Narudžbe', Unpaid: 'Neplaćeno' } } } })(
    { ...config(), i18n: { supportedLanguages: { en: {}, hr: {} } } } as unknown as Config)
  assert.deepEqual((dashboard(hr).widgets as unknown as { label: unknown }[])[0].label, { en: 'Orders · unpaid', hr: 'Narudžbe · neplaćeno' })

  // two that show the same are told to say what they are called
  await assert.rejects(async () => widgetsPlugin({ widgets: [figure('posts'), figure('posts', { where: { status: { equals: 'draft' } } })] })(config()), /give one of them a `slug` of its own/)
})
