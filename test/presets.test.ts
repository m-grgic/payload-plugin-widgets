import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Config, Field } from 'payload'
import { source, widgetsPlugin } from '../src/index'
import { MOST_PRESETS, presetsOf, type Preset } from '../src/presets'
import { settingsOf } from '../src/options'

// The ready choices of the drawer: made of what a source has, and never of anything the drawer's fields do not offer.

const fields = [
  { name: 'title', type: 'text' },
  { name: 'status', type: 'select', options: ['paid', 'open'] },
  { name: 'total', type: 'number' },
  { name: 'createdAt', type: 'date' },
  { name: 'updatedAt', type: 'date' },
]
const orders = source('orders' as never, {
  label: 'Orders',
  filters: { unpaid: { label: 'Not paid yet', where: { status: { equals: 'open' } } } },
  measures: { revenue: { sum: 'total', label: 'Revenue' } },
  groups: { status: 'Status' },
} as never)

type Loose = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any
const flat = (all: Field[]): Loose[] => all.flatMap(field => ('fields' in field && !('name' in field) ? flat(field.fields) : [field as Loose]))

const build = async (options: Parameters<typeof widgetsPlugin>[0]) => {
  const built = await widgetsPlugin(options)({ collections: [{ slug: 'orders', fields }, { slug: 'notes', fields: [{ name: 'title', type: 'text' }] }] } as unknown as Config)
  return built.admin?.dashboard?.widgets ?? []
}

test('each of the drawer\'s widgets has a preview and the presets of every source, set to what its fields offer', async () => {
  const widgets = await build({ sources: { orders: orders as never } })
  for (const slug of ['figure', 'records', 'chart']) {
    const widget = widgets.find(one => one.slug === slug)
    assert.ok(widget?.fields, slug)
    const all = flat(widget.fields)
    const byName = Object.fromEntries(all.map(field => [field.name, field]))

    // the preview is told which widget to have drawn, and is the first thing in the drawer
    assert.equal((widget.fields[0] as Loose).name, 'preview')
    assert.equal(byName.preview.type, 'ui')
    assert.equal(byName.preview.admin.components.Field.path, 'payload-plugin-widgets/client#Preview')
    assert.equal(byName.preview.admin.components.Field.clientProps.widget, slug)

    assert.equal(byName.presets.type, 'ui')
    assert.equal(byName.presets.admin.components.Field.path, 'payload-plugin-widgets/client#Presets')
    const offered = byName.presets.admin.components.Field.clientProps.presets as Record<string, Preset[]>
    assert.deepEqual(Object.keys(offered).sort(), ['notes', 'orders'], slug)

    for (const [name, list] of Object.entries(offered)) {
      assert.ok(list.length > 0 && list.length <= MOST_PRESETS, `${slug} of ${name}`)
      // no two are called the same
      assert.equal(new Set(list.map(preset => JSON.stringify(preset.label))).size, list.length, `${slug} of ${name}`)
      for (const preset of list) {
        for (const [path, value] of Object.entries(preset.values)) {
          const field = byName[path]
          assert.ok(field, `${slug}: there is no field called ${path}`)
          if (value === null) continue
          if (field.type !== 'select') continue
          const values = (field.options as (string | { value: string })[]).map(option => (typeof option === 'string' ? option : option.value))
          assert.ok(values.includes(String(value)), `${slug} of ${name}: ${path} is not offered "${String(value)}"`)
          // what is of a source is of the one the preset is for
          if (String(value).includes('.')) assert.ok(String(value).startsWith(`${name}.`))
        }
      }
    }
  }
})

test('the presets are made of what the source has', async () => {
  const built = await widgetsPlugin({ sources: { orders: orders as never } })({ collections: [{ slug: 'orders', fields }] } as unknown as Config)
  const from = settingsOf({ config: built } as never).sources.orders
  const named = (slug: string) => presetsOf(slug, 'orders', from).map(preset => preset.label.join(' · '))

  assert.deepEqual(named('figure'), ['How many · This month', 'Revenue · This month', 'How many · Any time', 'How many · Not paid yet'])
  assert.deepEqual(named('records'), ['The latest', 'Not paid yet'])
  assert.deepEqual(named('chart'), ['How many · The last 12 months', 'Revenue · The last 12 months', 'How many · Status', 'Revenue · Status', 'Status · The last 12 months'])

  const figure = presetsOf('figure', 'orders', from)
  assert.deepEqual(figure[1].values, { filter: null, measure: 'orders.revenue', calc: 'sum', period: 'month', date: null, from: null, to: null, compare: 'previous' })
  // one pressed after another leaves nothing of the first: all of them set the same fields
  for (const slug of ['figure', 'records', 'chart']) {
    const keys = presetsOf(slug, 'orders', from).map(preset => Object.keys(preset.values).sort().join())
    assert.equal(new Set(keys).size, 1, slug)
  }
  assert.deepEqual(presetsOf('shared', 'orders', from), [])
})

test('where nobody sets up widgets, or not of a source, nothing is offered of it', async () => {
  assert.equal((await build({ sources: { orders: orders as never }, userWidgets: false })).some(widget => widget.slug === 'figure'), false)
  const figure = (await build({ sources: { orders: orders as never }, userWidgets: { sources: ['notes'] } })).find(widget => widget.slug === 'figure')
  const presets = flat(figure!.fields!).find(field => field.name === 'presets')!.admin.components.Field.clientProps.presets
  assert.deepEqual(Object.keys(presets), ['notes'])
})
