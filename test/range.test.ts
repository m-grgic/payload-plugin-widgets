import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Config, PayloadRequest } from 'payload'
import { contextFor } from '../src/context'
import { widgetsPlugin } from '../src/index'
import { rangeAs, rangeIn } from '../src/range'
import { readFigure, readList } from '../src/read'

// The period of the whole dashboard: what the cookie says of it, and which widgets are read for it.

test('the cookie says a period by name or two days, and anything else is no period', () => {
  assert.deepEqual(rangeIn('a=1; widgets-range=last30; b=2'), { period: 'last30' })
  assert.deepEqual(rangeIn(`widgets-range=${encodeURIComponent(rangeAs({ period: 'custom', from: '2025-03-07' }))}`), { period: 'custom', from: '2025-03-07' })
  for (const none of [null, '', 'widgets-range=all', 'widgets-range=dashboard', 'widgets-range=past', 'widgets-range=custom%3A%3A', 'widgets-range=custom%3A1%20or%201%3A', 'widgets-range=%E0%A4%A']) assert.equal(rangeIn(none), undefined, String(none))
})

const fields = [{ name: 'total', type: 'number' }, { name: 'createdAt', type: 'date' }, { name: 'updatedAt', type: 'date' }]

test('a figure with no period of its own is read for the dashboard\'s, and a list only where it asks', async () => {
  const built = await widgetsPlugin({ layout: { range: true } })({ collections: [{ slug: 'orders', fields }] } as unknown as Config)
  assert.ok((built.admin?.components?.beforeDashboard ?? []).some(one => String(one).endsWith('#RangeBar')))
  const asked: Record<string, unknown>[] = []
  const answer = (args: Record<string, unknown>) => (asked.push(args), Promise.resolve({ docs: [], totalDocs: 0 }))
  const payload = {
    config: { ...built, routes: { admin: '/admin' } },
    collections: { orders: { config: { slug: 'orders', fields, flattenedFields: fields, access: { read: () => true }, hooks: {} } } },
    db: { name: 'mongoose' },
    logger: { warn: () => {}, info: () => {}, error: () => {} },
    find: answer,
    count: answer,
  }
  const req = { payload, user: { id: 1, collection: 'users' }, headers: new Headers() } as unknown as PayloadRequest
  const context = { ...contextFor(req), range: { period: 'custom' as const, from: '2025-03-07', to: '2025-03-31' } }
  const dated = () => JSON.stringify(asked.splice(0)).includes('2025-03-07')

  await readFigure(context, { source: 'orders' })
  assert.ok(dated(), 'no period of its own')
  await readFigure(context, { source: 'orders', period: 'all' })
  assert.ok(!dated(), 'any time is kept out of it')
  await readFigure(context, { source: 'orders', period: 'year' })
  assert.ok(!dated(), 'its own period stands')
  await readList(context, { source: 'orders' })
  assert.ok(!dated(), 'a list does not follow')
  await readList(context, { source: 'orders', period: 'dashboard' })
  assert.ok(dated(), 'unless it asks')
  // with nothing chosen it is any time, and a comparison it asked for is left out rather than refused
  const figure = await readFigure(contextFor(req), { source: 'orders', period: 'dashboard', compare: 'previous' })
  assert.ok(!dated())
  assert.equal(typeof figure.value, 'string')
})
