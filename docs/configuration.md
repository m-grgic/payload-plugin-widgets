# Configuration

- [Installing](#installing)
- [The options](#the-options)
- [Ready-made widgets](#ready-made-widgets): [figures](#figures), [lists](#lists), [what all of them take](#what-all-of-them-take)
- [Languages, time and numbers](#languages-time-and-numbers)
- [Entries](#entries)

## Installing

```sh
pnpm add payload-plugin-widgets
```

```ts
// payload.config.ts
import { buildConfig } from 'payload'
import { widgetsPlugin } from 'payload-plugin-widgets'

export default buildConfig({
  // …
  plugins: [widgetsPlugin()],
})
```

Then write the import map again, as after adding any plugin that brings components:

```sh
pnpm payload generate:importmap
```

That is all. There is no stylesheet to add and no route to mount: the components bring their styles, and
everything is read on the server.

Put the plugin **after the plugins that add collections**. It runs with `order: 100`, so plugins that leave their
order open come first anyway; a collection that is added later still is named in a warning when Payload starts.

## The options

```ts
widgetsPlugin({
  sources,       // { [name]: source(…) | boolean }; false only for a collection there is
  discover,      // false: only the declared sources
  strict,        // true; false has a field that is not there only logged as Payload starts
  widgets,       // figure(…), list(…), chart(…), widget(…)
  layout,        // { collections: true, order: 'figures', arrange, range }: the dashboard somebody starts with
  views,         // { [name]: { kind: 'figure' | 'list' | 'chart', label, Component } }
  userWidgets,   // { kinds, sources, access } or false: what the drawer offers, and to whom
  i18n,          // { translations, plurals, translate, plural, locale }
  timeZone,      // 'UTC'
  weekStartsOn,  // 1
  currency,      // 'EUR'
  format,        // (value, { style, locale, currency }) => string | undefined
  tools,         // true; false, or { download: false }: the buttons in the head of a list and a chart
  sums,          // 'database'; 'records' to read record by record always
  cache,         // seconds what was read is kept for, or { seconds, store } to keep it in a store of your own; nothing is kept without it
  limits,        // { records: 20000, groups: 1000, timeoutMs }
  inspector,     // true while developing: the page at /admin/widgets; in production true, or an access, to have it
})
```

| Option | | See |
| --- | --- | --- |
| `sources` | The sources, by name: `false` leaves a collection out, `source(…)` declares one. | [Sources](./sources-and-measures.md) |
| `discover` | `false` to have only the sources that are declared. | [Sources](./sources-and-measures.md#what-is-found-by-itself) |
| `strict` | Whether a widget or a source set up with a field that is not there stops the config. `true` where it is left out. | [Errors](./errors.md#strict) |
| `widgets` | The dashboard everybody starts with. | [Below](#ready-made-widgets), [charts](./charts.md) |
| `layout` | How the starting dashboard is laid out. | [Below](#the-starting-layout) |
| `views` | Ways of your own to draw a widget. | [Advanced](./advanced.md#a-view) |
| `userWidgets` | Which widgets anybody may set up in the drawer. | [User widgets and access](./user-widgets-and-access.md#which-widgets-the-drawer-offers) |
| `i18n`, `timeZone`, `weekStartsOn`, `currency`, `format` | How things are said. | [Below](#languages-time-and-numbers) |
| `tools` | Whether a list and a chart can be read again and downloaded. | [Charts](./charts.md#read-again-and-downloaded) |
| `sums`, `cache`, `limits` | What is asked of the database. | [Limits and performance](./limits-and-performance.md) |
| `inspector` | The page at `/admin/widgets` that lists every name the plugin made of the config. There while developing, and in production only where it is asked for: `true`, or an access of your own. | [The inspector](./development.md#the-inspector) |

A widget of `admin.dashboard.widgets` keeps its slug: a ready-made one may not take it.

## The starting layout

Without anything said, figures come first as small tiles, then lists and charts at half the row (one alone takes
all of it), then Payload's cards of every collection. To change that:

```ts
widgetsPlugin({
  widgets: [
    figure(invoices, { slug: 'unpaid', label: 'Unpaid invoices', measure: 'total', width: 'small' }),
    chart(invoices, { slug: 'by-month', label: 'Invoiced by month', by: 'time', width: 'full' }),
  ],
  layout: { collections: false, order: 'given' },
})
```

| | Where it is left out | |
| --- | --- | --- |
| `width` on a widget | `'x-small'` for a figure, `'medium'` or `'full'` for the rest | `'x-small'`, `'small'`, `'medium'`, `'large'`, `'x-large'` or `'full'`. |
| `layout.collections` | `true` | `false` leaves out Payload's cards of every collection. |
| `layout.order` | `'figures'` | `'given'` keeps the order of `widgets`, with no figures-first sorting. |
| `layout.arrange` | | `(laid, { req }) => laid`: the last word on what somebody starts with. |
| `layout.range` | `false` | `true` puts a choice of period above the dashboard, for the whole of it. See below. |

An `admin.dashboard.defaultLayout` of the project's own is used instead of all of this; the ready-made widgets are
then there to be added.

### A period for the whole dashboard

```ts
widgetsPlugin({ layout: { range: true } })
```

A choice of period then stands above the dashboard: any time, today, this week, month, quarter or year, last month
or year, the last 7, 30 or 90 days, the last 12 months, or between two dates. What is chosen is kept in a cookie of
the browser, so it is each person's own and still there the next day.

| A widget with | is read for |
|---|---|
| no `period`, a figure or a chart | the period chosen; any time where none is |
| no `period`, a list | any time: its rows are seldom about when |
| `period: 'dashboard'` | the period chosen, a list as well |
| `period: 'all'`, or any other | its own |

A figure with `compare` is compared where the period chosen has a beginning. On a page of your own, `RangeBar` from
`payload-plugin-widgets/rsc` is the same choice, and `Figure`, `Records` and `Chart` heed it there too; what is
read headless, with `readFigure` and the others, does not.

## Ready-made widgets

`widgets` in the options is the dashboard everybody starts with, in the order given: figures first in a row of
small tiles, then lists and charts side by side, then Payload's own list of collections.

Each is made by a function that takes a **source** (a collection's slug, or a
[declared source](./sources-and-measures.md#declaring-a-source)) and what it shows.

Everything in what it shows may be left out, the name too:

| | Where it is left out |
| --- | --- |
| `label` | What it shows: "Orders · unpaid · total", in every language of the admin. |
| `slug` | The label in small letters, `open-tasks` for "Open tasks"; without a label what it shows, `orders-total-unpaid-month`. |

The slug is what Payload keeps a widget by on everybody's dashboard, and `data-widget` in a stylesheet. One that
is left out changes when the label does, and whoever had placed the widget then finds it gone: give a `slug` to
a widget that is to stay put whatever it comes to be called. Two widgets may not have one slug, and none may be
called `figure`, `records` or `chart` (the drawer's own) or `collections` (Payload's).

The slug may also come first, as it had to before 0.7: `figure('sold', 'orders', { label: 'Sold this month' })`.

```ts
import { chart, figure, list, widgetsPlugin } from 'payload-plugin-widgets'

widgetsPlugin({
  widgets: [
    figure('tasks', { label: 'Open tasks', where: { status: { not_equals: 'done' } } }),
    chart('orders', { label: 'Orders by month', measure: 'total', by: 'time', period: 'last12', as: 'columns' }),
    list('orders', { label: 'Latest orders', limit: 5 }),
  ],
})
```

The collection slugs, the field names in `where`, `measure`, `by` and `date` are all offered and checked by the
editor from your `payload-types.ts`. What is still wrong as the config is built stops it, and says what was
probably meant: see [errors](./errors.md).

Charts have [a page of their own](./charts.md).

### Figures

![A figure as a number, as progress and over a sparkline](https://raw.githubusercontent.com/m-grgic/payload-plugin-widgets/main/docs/figures.png)

```ts
figure('orders', {
  slug: 'sold',
  label: 'Sold this month',
  measure: 'total',        // a number field (its sum), or { sum | avg | min | max: 'field' }; left out: how many
  period: 'month',
  compare: 'previous',     // also read for the period before
  goal: 5000,              // what it is set against
  as: 'progress',          // or 'sparkline'; left out: the number alone
  note: '{change} on last month · {left} to go',
})
```

| Option | | |
| --- | --- | --- |
| `measure` | `string \| { sum \| avg \| min \| max: field or formula, format?, currency? }` | How many there are where it is left out. A number field by name is added up. Of a declared source, one of its measures by name. One said in place is of a number field of the collection, or a [formula](./sources-and-measures.md#formulas). |
| `compare` | `'previous' \| 'year'` | Also read for the period before, or for the same days a year before. Needs a period that has a beginning: not `all`, `past` or `upcoming`, and `custom` only with a `from`. |
| `goal` | `number` | What the figure is set against, in what the measure counts. |
| `tone` | `{ warn?: Bound; bad?: Bound }`, a `Bound` being `{ above: number }` or `{ below: number }` | When the figure needs attention and when it is urgent, by what it comes to: `{ warn: { above: 10 }, bad: { above: 25 } }`, or `{ bad: { below: 3 } }` for what should not run low. The number itself counts, urgent has the last word, and it stands in place of the tone a filter's `note` or `remark` would give. A measure of your own takes part where it gives an `amount`. |
| `as` | `'number' \| 'progress' \| 'sparkline'` or a view of your own | `progress` draws how far towards the goal it is, and does not compile without a `goal`; `sparkline` what it was over the period. |
| `note` | `string` | The line under the number, in place of the usual one. |
| `fields`, `data` | `Field[]`, `object` | Settings of the widget's own in its drawer, and what they start as. A measure reads them from `context.data`. |
| `trusted` | `string[]` | With `overrideAccess`: which of `fields` whoever has it may set. See [access](./user-widgets-and-access.md#settings-of-a-widget-read-with-the-servers-access). |

Without a `note` a figure says the usual of what it was given: "+12% on the period before · 60% of €5,000.00". A
note can use:

| | |
| --- | --- |
| `{value}` | the figure as it is shown |
| `{note}` | what the line would have said |
| `{previous}`, `{change}` | with `compare`: what it was then, and by how much it changed ("+12%") |
| `{goal}`, `{percent}`, `{left}` | with a goal: the goal, how much of it this is, and how much is missing |

With `'previous'`, a week, a month, a quarter or a year to date is compared with the same days of the one before;
`lastMonth` and `lastYear` with the whole of the one before them; any other period with the one that is as long and
ends where it starts. On 31 March, "this month" is set against the whole of February. With `'year'`, any period is
set against the same days a year before, and the line says "on the year before".

### Lists

```ts
list('orders', { label: 'Latest orders', limit: 5 })
list(tasks, { label: 'My tasks', list: 'upcoming', filter: 'open' })
```

| Option | | |
| --- | --- | --- |
| `list` | `string` | One of the source's lists. Where it is left out, the first one a declared source declares, and the collection's own `latest` where it declares none. |
| `limit` | `number` | How many rows: 6 where it is left out, 20 at most. |
| `columns` | `string[]` | Fields of the collection: the list is then a table of them, in place of its own rows. |
| `sort` | `string` | The field a table is sorted by, `-` before it for the other way round. The latest first where it is left out. |

```ts
list('orders', { label: 'Latest orders', columns: ['number', 'customer', 'status', 'total'], sort: '-total' })
```

A column is any field the record says in one word: a text, a number, a date, a select, a checkbox, or a
relationship to one collection, which is said by its title. A number is written as the measure that adds it up is.
They are found in the collection, so a source with `discover: false` has none.

| `filter`, `where` | | As below. A list has no period. |
| `as` | a view of your own | A list is drawn as rows unless a [view](./advanced.md#a-view) draws it otherwise. |

Every row leads to its document; the head of the tile to the whole list. A [declared list](./sources-and-measures.md#a-list)
can say which rows are late, offer a link to a new document and a box that adds one by its title.

### What all of them take

| Option | | |
| --- | --- | --- |
| `label` | `string \| { [language]: string }` | What the tile is called; named after what the widget shows where it is left out. In English, said in the admin's other languages through [`i18n`](#languages-time-and-numbers), or given in several at once: `{ en: 'Orders', de: 'Bestellungen' }`. |
| `filter` | `string` | One of a declared source's filters. |
| `where` | a filter | Which records, as Payload filters them anywhere, typed against the collection. On top of `filter`. See [where and dates](./where-and-dates.md). |
| `period` | see [periods](./where-and-dates.md#periods) | Which records by date. Figures and charts. |
| `date` | field path | The date the period goes by, by its path as a source's `date` is (`sessions.createdAt`); the source's own where it is left out. |
| `from`, `to` | `'YYYY-MM-DD'` or a [moment](./where-and-dates.md#moments) | The first and the last day. Either may be left out. Given without a `period`, they are the period. See [periods](./where-and-dates.md#periods). |
| `access` | `Access` | [Who the widget is for](./user-widgets-and-access.md#who-sees-what), as Payload asks it of a collection: `({ req }) => boolean \| Where`. Whoever its source is for where it is left out. |
| `overrideAccess` | `boolean` | Figures and charts: [read with the server's access](./user-widgets-and-access.md#a-total-of-what-somebody-may-not-open) in place of the person's own. Needs an `access`. |
| `home` | `boolean \| Access` | Who *starts with it* on their dashboard, where that is fewer than it is for. `false` is nobody: it is then only there to be added. |
| `action` | `{ label, href }` | A link of your own in the head of the tile. `label` may be in several languages as well. |
| `after` | component path | Something of your own drawn under what the widget shows (`'src/components/Hint.tsx#Hint'`). It is handed `req`, `widgetSlug` and `widgetData`. |

A widget that is all your own, `widget(…)`, is on the [advanced](./advanced.md#a-widget-that-is-all-your-own) page.

## Languages, time and numbers

```ts
widgetsPlugin({
  timeZone: 'Europe/Zagreb',   // where a day starts and ends; UTC where it is left out
  weekStartsOn: 1,             // Monday, the default; 0 is Sunday
  currency: 'EUR',             // of amounts that do not say theirs, and the one charts are drawn in
  format: (value, { style, currency }) => (style === 'money' ? `${value.toFixed(2)} ${currency}` : undefined),
  i18n: {
    translations: { de: { 'Today': 'Heute', 'by {what}': 'nach {what}', 'Open tasks': 'Offene Aufgaben' } },
    plurals: { de: { record: { one: 'Eintrag', other: 'Einträge' } } },
    locale: language => (language === 'de' ? 'de-AT' : language),
  },
})
```

Everything is written in English and said in the language of the request. Numbers, amounts, hours and dates are
written by `Intl` in that language; `format` is only for where that is not how you write them, and whatever it
returns nothing for is written as usual.

- `STRINGS` is the full list of what the widgets say, to translate; `PLURALS` what they count. A key of
  `translations` that is nearly one of them, but not quite, is warned of as Payload starts, with what was meant:
  `de "A figure": did you mean "Figure"?`.
- What you write yourself (the label of a source, of a widget, of a filter, of an action) is said through the same
  dictionary. A label can also be given in several languages at once, as Payload's own are:
  `{ en: 'Orders', de: 'Bestellungen' }`.
- `plurals` are by language under what the thing is called for one in English, in the forms `Intl.PluralRules`
  names: `{ hr: { record: { one: 'zapis', few: 'zapisa', other: 'zapisa' } } }`.
- A project with a dictionary of its own gives `i18n.translate(language, text, vars)` and
  `i18n.plural(language, count, one, many)` instead.
- A day starts where `timeZone` says, a week on the day `weekStartsOn` says. A figure that is one day off around
  midnight wants a `timeZone`.

## Entries

| | |
| --- | --- |
| `payload-plugin-widgets` | For the Payload config, and anything else on the server: `widgetsPlugin`, `figure`, `list`, `chart`, `widget`, `source`, `count`, `sum`, `reckoned`, `amountOf`, `rows`, `records`, `counted`, `anyOf`, `selected`, `raw`, `readFigure`, `readList`, `readChart`, `Unavailable`, `Misconfigured`, `TimedOut`, `STRINGS`, `PLURALS`, `PERIODS`, `VIEWS`, and the types. It imports no component. |
| `payload-plugin-widgets/rsc` | Server components: `Figure`, `Records`, `Chart`, `gated`, `contextFor`, the tiles, and `FigureViewProps`, `ListViewProps`, `ChartViewProps`. See [headless](./headless.md) and [advanced](./advanced.md). |
| `payload-plugin-widgets/client` | The client components the drawer and the tiles use. The import map points at them; there is seldom a reason to import one. |
| `payload-plugin-widgets/advanced` | Helpers that are less settled than the rest, and may change in a minor version. See [advanced](./advanced.md#the-advanced-entry). |
| `payload-plugin-widgets/widgets.css` | The stylesheet. |

The types the root entry exports: `Options`, `Sources`, `FigureOptions`, `ListOptions`, `ChartOptions`,
`WidgetDefinition` (what `figure`, `list`, `chart` and `widget` return), `Action`, `Home`, `Layout`, `CacheStore`, `CollectionHint`,
`FieldHint`, `Moment`, `Dictionary`, `Plurals`, `WidgetString`, `Problem`, `ProblemCode`, `Bar`, `ChartReading`,
`Series`, `FigureReading`, `ListReading`, `ReadFigureOptions`, `ReadListOptions`, `ReadChartOptions`, `Source`,
`AnySource`, `Measure`, `MeasureSpec`, `Reckoned`, `Formula`, `Test`, `Compared`, `Condition`, `Aside`, `Asked`, `Narrowing`,
`WhereOf`, `FieldWhere`, `RawWhere`, `Filter`, `List`, `Row`, `More`, `Reading`, `Context`, `Selection`, `Period`,
`Compare`, `Every`, `Format`, `Label`, `Access`, `Viewer`, `View`, and the helpers `Doc`, `Fields`, `Numbers`, `Paths`, `From`, `Kind`,
`Calc`, `Amount`, `Point`, `Selected`, `Sort`, `Tone`, `Vars`.
