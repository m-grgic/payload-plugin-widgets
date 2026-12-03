import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Config, PayloadRequest } from 'payload'
import { readList, source, widgetsPlugin } from '../src/index'

// A list asked for as a table: the fields it names are its columns, said as the admin would say them.

const fields = [
  { name: 'title', type: 'text' },
  { name: 'status', type: 'select', options: [{ label: 'Paid', value: 'paid' }, { label: 'Open', value: 'open' }] },
  { name: 'total', type: 'number' },
  { name: 'lines', type: 'array', fields: [{ name: 'net', type: 'number' }] },
  { name: 'createdAt', type: 'date' },
  { name: 'updatedAt', type: 'date' },
]
const docs = [
  { id: 1, title: 'First', status: 'paid', total: 1200, createdAt: '2026-11-01T10:00:00.000Z' },
  { id: 2, title: '', status: 'open', total: null, createdAt: '2026-11-02T10:00:00.000Z' },
]

test('a list given columns is a table of those fields, sorted as it is asked', async () => {
  const built = await widgetsPlugin({})({ collections: [{ slug: 'orders', admin: { useAsTitle: 'title' }, fields }] } as unknown as Config)
  const asked: Record<string, unknown>[] = []
  const payload = {
    config: { ...built, routes: { admin: '/admin' } },
    collections: { orders: { config: { slug: 'orders', fields, flattenedFields: fields, access: { read: () => true }, hooks: {} } } },
    db: { name: 'mongoose' },
    logger: { warn: () => {}, info: () => {}, error: () => {} },
    find: (args: Record<string, unknown>) => (asked.push(args), Promise.resolve({ docs, totalDocs: docs.length })),
    count: () => Promise.resolve({ totalDocs: docs.length }),
  }
  const req = { payload, user: { id: 1, collection: 'users' }, headers: new Headers() } as unknown as PayloadRequest

  // what a row of rows has is no column, and neither is a field there is none of
  const table = await readList(req, 'orders', { columns: ['title', 'status', 'total', 'lines.net', 'nothing'], sort: '-total' } as never)
  assert.deepEqual(table.columns, ['Title', 'Status', 'Total'])
  assert.deepEqual(table.rows.map(row => row.cells), [['First', 'Paid', '1,200'], ['', 'Open', '']])
  // a row is still a title and a detail, for whatever draws it as one
  assert.deepEqual(table.rows.map(row => [row.title, row.detail]), [['First', 'Paid · 1,200'], ['#2', 'Open']])
  assert.equal(asked.find(one => one.sort)?.sort, '-total')

  // sorted by what is no column of it, it is the latest first; and without columns it is the list it was
  await readList(req, 'orders', { columns: ['title'], sort: 'secret' } as never)
  assert.equal(asked.filter(one => one.sort).at(-1)?.sort, '-createdAt')
  assert.equal((await readList(req, 'orders')).columns, undefined)
})

test('a declared source handed over itself is read as the plugin settled it: with the list and the columns of its collection', async () => {
  const orders = source('orders', { label: 'Orders', filters: { paid: { label: 'Paid', where: { status: { equals: 'paid' } } } } } as never)
  const built = await widgetsPlugin({ sources: { orders } } as never)({ collections: [{ slug: 'orders', admin: { useAsTitle: 'title' }, fields }] } as unknown as Config)
  const payload = {
    config: { ...built, routes: { admin: '/admin' } },
    collections: { orders: { config: { slug: 'orders', fields, flattenedFields: fields, access: { read: () => true }, hooks: {} } } },
    db: { name: 'mongoose' },
    logger: { warn: () => {}, info: () => {}, error: () => {} },
    find: () => Promise.resolve({ docs, totalDocs: docs.length }),
    count: () => Promise.resolve({ totalDocs: docs.length }),
  }
  const req = { payload, user: { id: 1, collection: 'users' }, headers: new Headers() } as unknown as PayloadRequest
  // it declares no list: the collection's own is shown, and a table has its fields
  assert.equal((await readList(req, orders as never)).rows.length, 2)
  assert.deepEqual((await readList(req, orders as never, { columns: ['title', 'total'] } as never)).columns, ['Title', 'Total'])
})
