# Recipes

Short pieces to copy. Each goes into `widgetsPlugin({ … })` unless it says otherwise. Every option is on the
[cheat sheet](./cheat-sheet.md).

The examples are of a small shop: `orders` with `total`, `cost`, `status` and `customer`; `tasks` with `status`,
`assignee` and `dueDate`; `leads` with `status`; users with `roles`. Put your own collections and fields in their
place: the editor offers and checks the names.

- Figures: [a KPI row](#a-kpi-row), [against a goal](#sold-this-month-against-a-goal), [over a sparkline](#a-figure-over-a-sparkline)
- Charts: [by month](#revenue-by-month-as-columns), [a donut](#a-split-by-status-as-a-donut), [shares](#shares-over-time), [an area](#an-area-chart), [two measures](#two-measures-in-one-chart)
- Sources: [my tasks](#my-tasks), [a note under a count](#a-count-with-a-note-under-it), [a formula](#a-measure-with-a-formula), [a `read` of your own](#a-measure-that-reads-its-own-way), [a renamed source](#a-renamed-source)
- Pages: [one customer's chart](#a-chart-on-the-page-of-one-customer), [a widget of your own](#a-widget-of-your-own-in-a-panel), [the data alone](#the-number-alone-for-an-endpoint)
- Access: [only admins](#a-figure-only-admins-see), [a total of what they may not open](#a-total-of-what-somebody-may-not-open), [who may set widgets up](#who-may-set-widgets-up)
- Layout: [a starting layout of your own](#a-starting-layout-of-your-own)

## A KPI row

Three figures, each set against the period before or the same days a year before.

```ts
import { figure, widgetsPlugin } from 'payload-plugin-widgets'

widgetsPlugin({
  widgets: [
    figure('orders', { label: 'Orders this month', period: 'month', compare: 'previous' }),
    figure('orders', { label: 'Sold this month', measure: 'total', period: 'month', compare: 'previous' }),
    figure('orders', { label: 'Average order', measure: { avg: 'total', format: 'money' }, period: 'month', compare: 'year' }),
  ],
})
```

See [figures](./configuration.md#figures).

## Sold this month against a goal

A figure drawn as progress says how far towards its goal it is. It does not compile without a `goal`.

```ts
figure('orders', {
  label: 'Sold this month',
  measure: 'total',
  period: 'month',
  goal: 5000,
  as: 'progress',
  note: '{percent} of {goal} · {left} to go',
})
```

## A figure over a sparkline

The number, over a line of what it was through the period.

```ts
figure('orders', { label: 'Sold in the last 30 days', measure: 'total', period: 'last30', as: 'sparkline' })
```

## Revenue by month as columns

A measure over time, a column for each month.

```ts
chart('orders', { label: 'Revenue by month', measure: 'total', by: 'time', every: 'month', period: 'last12', as: 'columns' })
```

See [charts](./charts.md).

## A split by status as a donut

One measure split by one field, as parts of a ring.

```ts
chart('orders', { label: 'Orders by status', by: 'status', period: 'year', as: 'donut' })
```

## Shares over time

Every column reaches 100%, and each series is its share of it. It needs a `series`, or several measures.

```ts
chart('orders', { label: 'Revenue by status', measure: 'total', by: 'time', series: 'status', every: 'month', period: 'last12', as: 'share' })
```

## An area chart

A line filled under it.

```ts
chart('orders', { label: 'Revenue by week', measure: 'total', by: 'time', every: 'week', period: 'last90', as: 'area' })
```

## Two measures in one chart

Several measures are a series each. Those that are not written alike each get a scale of their own.

```ts
chart('orders', { label: 'Revenue and orders', measure: ['total', 'count'], by: 'time', period: 'last12', as: 'line' })
```

See [several series](./charts.md#several-series).

## My tasks

A filter that is worked out for whoever is looking: its `where` is a function of the [context](./advanced.md#the-context).

```ts
import { figure, list, source, widgetsPlugin } from 'payload-plugin-widgets'

const tasks = source('tasks', {
  date: 'dueDate',
  filters: {
    mine: { label: 'Mine', where: ({ as }) => ({ assignee: { equals: as.user.id }, status: { not_equals: 'done' } }) },
  },
})

widgetsPlugin({
  sources: { tasks },
  widgets: [
    figure(tasks, { label: 'My open tasks', filter: 'mine' }),
    list(tasks, { label: 'My tasks', filter: 'mine', limit: 8 }),
  ],
})
```

## A count with a note under it

The line under a count says how many of them are in another filter of the source, with nothing to work out.

```ts
const leads = source('leads', {
  filters: {
    open: {
      where: { status: { not_in: ['won', 'lost'] } },
      note: { count: 'fresh', some: '{count} not contacted yet', none: 'All contacted', empty: 'No open leads', tone: 'warn' },
    },
    fresh: { where: { status: { equals: 'new' } } },
  },
})

widgetsPlugin({
  sources: { leads },
  widgets: [figure(leads, { label: 'Open leads', filter: 'open' })],
})
```

See [what a count says under it](./sources-and-measures.md#what-a-count-says-under-it).

## A measure with a formula

A little arithmetic over several fields, which the database works out on Postgres.

```ts
const orders = source('orders', {
  measures: {
    margin: { sum: { subtract: ['total', 'cost'] }, format: 'money', label: 'Margin' },
  },
})

widgetsPlugin({
  sources: { orders },
  widgets: [figure(orders, { label: 'Margin this month', measure: 'margin', period: 'month' })],
})
```

It can be said in place on a widget as well:

```ts
figure('orders', { label: 'Margin this month', measure: { sum: { subtract: ['total', 'cost'] }, format: 'money' }, period: 'month' })
```

See [formulas](./sources-and-measures.md#formulas).

## A measure that reads its own way

For what no sum says. `read` is handed one object, and `records` takes it as it is.

```ts
import { records, source } from 'payload-plugin-widgets'

const orders = source('orders', {
  measures: {
    median: {
      label: 'Median order',
      read: async asked => {
        const { context } = asked
        const totals = (await records(asked, ['total'])).map(doc => doc.total ?? 0).sort((a, b) => a - b)
        const middle = totals[Math.floor(totals.length / 2)] ?? 0
        return {
          value: context.money(middle, context.currency),
          amount: middle,
          note: context.plural(totals.length, 'order', 'orders'),
        }
      },
    },
  },
})
```

The records are read one by one, at most `limits.records` of them. See
[a measure written out](./sources-and-measures.md#a-measure-written-out).

## A chart on the page of one customer

A source says how it is narrowed to one of something, and a component on any page of the admin is given which one.

```ts
const orders = source('orders', {
  measures: { revenue: { sum: 'total', format: 'money' } },
  scopes: { customer: id => ({ customer: { equals: id } }) },
})
```

```tsx
import type { PayloadRequest } from 'payload'
import { Chart } from 'payload-plugin-widgets/rsc'
import { orders } from '../sources'

export const CustomerRevenue = ({ req, id }: { req: PayloadRequest; id: number | string }) => (
  <Chart req={req} source={orders} measure="revenue" by="time" period="last12" scope={{ customer: id }} as="columns" quiet />
)
```

See [on any other page](./headless.md#on-any-other-page).

## A figure only admins see

`access` is Payload's own `Access`. Nobody else is offered the widget, and nobody else starts with it.

```ts
import type { Access } from 'payload'

const admins: Access = ({ req }) => Boolean(req.user?.roles?.includes('admin'))

figure('orders', { label: 'Sold this year', measure: 'total', period: 'year', access: admins })
```

See [who sees what](./user-widgets-and-access.md#who-sees-what).

## A total of what somebody may not open

Read with the server's access, for people the collection does not let read it. It has to say who it is for.

```ts
figure('orders', {
  slug: 'revenue',
  label: 'Revenue this month',
  measure: 'total',
  period: 'month',
  overrideAccess: true,
  access: ({ req }) => Boolean(req.user?.roles?.some(role => role === 'admin' || role === 'sales')),
})
```

See [a total of what somebody may not open](./user-widgets-and-access.md#a-total-of-what-somebody-may-not-open).

## A widget of your own in a panel

Any server component, in the tile the others are drawn in. `gated` keeps it to whoever its `access` says it is for.

```ts
import { widget } from 'payload-plugin-widgets'

widget('stock', { label: 'Stock', Component: 'src/components/Stock.tsx#Stock', size: 'wide' })
```

```tsx
// src/components/Stock.tsx
import { gated, Panel } from 'payload-plugin-widgets/rsc'

export const Stock = gated(async ({ req }) => (
  <Panel label="Stock" note="As of this morning" action={{ label: 'All', href: '/admin/collections/stock' }} name="stock">
    <StockTable req={req} />
  </Panel>
))
```

Run `payload generate:importmap` after adding one. See
[a widget that is all your own](./advanced.md#a-widget-that-is-all-your-own).

## The number alone, for an endpoint

What a figure would show, without the tile.

```ts
import { readFigure } from 'payload-plugin-widgets'

const { value, amount, note } = await readFigure(req, 'orders', { measure: 'total', period: 'month', compare: 'previous' })
```

See [the data alone](./headless.md#the-data-alone).

## Who may set widgets up

Only admins may add a "Figure", a "List" or a "Chart" in the drawer. The ready-made widgets stay for everybody.

```ts
widgetsPlugin({
  userWidgets: { access: ({ req }) => Boolean(req.user?.roles?.includes('admin')) },
})
```

Narrowed further, to figures and charts of two sources:

```ts
widgetsPlugin({
  userWidgets: {
    kinds: ['figure', 'chart'],
    sources: ['orders', 'tasks'],
    access: ({ req }) => Boolean(req.user?.roles?.includes('admin')),
  },
})
```

See [which widgets the drawer offers](./user-widgets-and-access.md#which-widgets-the-drawer-offers).

## A renamed source

A declared source says what it was called before, so the widgets people set up under that name keep working.

```ts
widgetsPlugin({
  sources: {
    sales: source('orders', { aliases: ['orders'], label: 'Sales' }),
  },
})
```

## A starting layout of your own

Each widget says how wide it starts out, and `layout` has the rest: no collection cards, the order as given, and
`arrange` with the last word for whoever asks.

```ts
widgetsPlugin({
  widgets: [
    chart('orders', { slug: 'by-month', label: 'Revenue by month', measure: 'total', by: 'time', period: 'last12', as: 'columns', width: 'full' }),
    figure('orders', { slug: 'sold', label: 'Sold this month', measure: 'total', period: 'month', width: 'small' }),
    figure('tasks', { slug: 'open-tasks', label: 'Open tasks', where: { status: { not_equals: 'done' } }, width: 'small' }),
    list('orders', { slug: 'latest-orders', label: 'Latest orders', width: 'large' }),
  ],
  layout: {
    collections: false,
    order: 'given',
    // the sales team starts with the latest orders on top
    arrange: (laid, { req }) => (req.user?.roles?.includes('sales')
      ? [...laid.filter(({ widgetSlug }) => widgetSlug === 'latest-orders'), ...laid.filter(({ widgetSlug }) => widgetSlug !== 'latest-orders')]
      : laid),
  },
})
```

See [the starting layout](./configuration.md#the-starting-layout).
