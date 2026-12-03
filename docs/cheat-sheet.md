# Cheat sheet

Every option on one page. Each line links to where more is said of it. Short examples to copy are in the
[recipes](./recipes.md).

- [The plugin's options](#the-plugins-options): [`layout`](#layout), [`userWidgets`](#userwidgets), [`limits`](#limits), [`i18n`](#i18n), [`views`](#views)
- [Ready-made widgets](#ready-made-widgets): [all of them](#what-figure-list-and-chart-all-take), [`figure`](#figure), [`list`](#list), [`chart`](#chart), [`widget`](#widget)
- [How a widget is drawn](#how-a-widget-is-drawn)
- [Periods](#periods) and [moments](#moments)
- [Formats](#formats)
- [`source`](#source): [filters](#a-filter), [a filter's `note`](#a-filters-note), [measures](#a-measure), [lists](#a-list), [formulas](#formulas)
- [Hints on a collection or a field](#hints-on-a-collection-or-a-field)
- [The data alone](#the-data-alone)
- [Components](#components): [`Figure`, `Records` and `Chart`](#figure-records-and-chart), [the tiles](#the-tiles)
- [Entries](#entries)

## The plugin's options

```ts
widgetsPlugin({ sources, discover, strict, widgets, layout, views, userWidgets, i18n, timeZone, weekStartsOn, currency, format, sums, tools, cache, limits, inspector })
```

| Option | Takes | Where it is left out | | See |
| --- | --- | --- | --- | --- |
| `sources` | `{ [name]: source(…) \| boolean }` | every collection | The sources by name. `false` leaves a collection out, `source(…)` declares one. | [Sources](./sources-and-measures.md#sources) |
| `discover` | `boolean` | `true` | `false` to have only the sources that are declared. | [What is found by itself](./sources-and-measures.md#what-is-found-by-itself) |
| `strict` | `boolean` | `true` | Whether a field that is not there stops the config. `false` has it only logged as Payload starts. | [Errors](./errors.md#strict) |
| `widgets` | `figure(…)`, `list(…)`, `chart(…)`, `widget(…)` | none | The dashboard everybody starts with, in the order given. | [Ready-made widgets](./configuration.md#ready-made-widgets) |
| `layout` | `{ collections, order, arrange, range }` | `{}` | How the starting dashboard is laid out. [Below](#layout). | [The starting layout](./configuration.md#the-starting-layout) |
| `views` | `{ [name]: { kind, label, Component } }` | none | Ways of your own to draw a widget. [Below](#views). | [A view](./advanced.md#a-view) |
| `userWidgets` | `false \| { access, kinds, sources, share }` | all, for everybody | What the drawer offers, and to whom. [Below](#userwidgets). | [Which widgets the drawer offers](./user-widgets-and-access.md#which-widgets-the-drawer-offers) |
| `i18n` | `{ translations, plurals, translate, plural, locale }` | English | How things are said in the admin's other languages. [Below](#i18n). | [Languages, time and numbers](./configuration.md#languages-time-and-numbers) |
| `timeZone` | an IANA zone, `'Europe/Zagreb'` | `'UTC'` | Where a day starts and ends. | [Languages, time and numbers](./configuration.md#languages-time-and-numbers) |
| `weekStartsOn` | `0` to `6` | `1`, Monday | The day a week starts on. `0` is Sunday. | [Languages, time and numbers](./configuration.md#languages-time-and-numbers) |
| `currency` | a currency code | `'EUR'` | The currency of amounts that do not say theirs, and the one charts are drawn in. | [Money](./charts.md#money) |
| `format` | `(value, { style, locale, currency }) => string \| undefined` | written by `Intl` | Asked first for every number shown. What it returns nothing for is written as usual. | [Formats](./sources-and-measures.md#formats) |
| `tools` | `boolean \| { refresh?, download? }` | both | The buttons in the head of a list and a chart: read again, and download as CSV. | [Charts](./charts.md#read-again-and-downloaded) |
| `sums` | `'database' \| 'records'` | `'database'` | `'records'` has everything read record by record. | [Where the adding is done](./limits-and-performance.md#where-the-adding-is-done) |
| `cache` | seconds, or `{ seconds, store }` | `0`, nothing kept | For how long what a figure and a chart read is kept, for each person apart. | [Kept for a while](./limits-and-performance.md#kept-for-a-while) |
| `limits` | `{ records, groups, timeoutMs }` | see [below](#limits) | How much a widget may ask of the database. | [`limits`](./limits-and-performance.md#limits) |
| `inspector` | `boolean \| Access` | `true` while developing, `false` in production | The page at `/admin/widgets` that lists every name the plugin made of the config. `true` is for whoever may use the admin, an access for whoever it lets. | [The inspector](./development.md#the-inspector) |

### `layout`

| Option | Takes | Where it is left out | |
| --- | --- | --- | --- |
| `collections` | `boolean` | `true` | `false` leaves out Payload's cards of every collection. |
| `order` | `'figures' \| 'given'` | `'figures'` | `'figures'` puts the small tiles first. `'given'` keeps the order of `widgets`. |
| `arrange` | `(laid, { req }) => laid` | | The last word. It is given what the plugin laid out for whoever asks, as `{ widgetSlug, width }[]`, and returns what they start with. May be async. |
| `range` | `boolean` | `false` | A choice of period above the dashboard. Figures and charts with no `period` are read for it, a list with `period: 'dashboard'`; `period: 'all'` keeps a widget out. |

Each widget says its own `width`. An `admin.dashboard.defaultLayout` of the project's own is used instead of all
of it. See [the starting layout](./configuration.md#the-starting-layout).

### `userWidgets`

`false` for none; the ready-made ones stay.

| Option | Takes | Where it is left out | |
| --- | --- | --- | --- |
| `access` | Payload's `Access`, `({ req }) => …` | everybody signed in | Who may have them. A `Where` it answers with counts as a yes. One that throws is a no. |
| `kinds` | `('figure' \| 'list' \| 'chart')[]` | all three | Which kinds are offered. |
| `sources` | `string[]` | any | Which sources they may be of, by the name a source is given or its collection. |
| `share` | `Access`, or `{ access, with }` | nobody | Who may share a widget they set up with the others, and who has the shared ones. Adds the collection `widgets-shared`. See [Sharing a widget](./user-widgets-and-access.md#sharing-a-widget). |

See [which widgets the drawer offers](./user-widgets-and-access.md#which-widgets-the-drawer-offers).

### `limits`

| Option | Takes | Where it is left out | |
| --- | --- | --- | --- |
| `records` | `number` | 20,000 | How many records a widget reads at most where they are read one by one. |
| `groups` | `number` | 1,000 | How many values of a field a tally keeps apart at most. The rest are counted as one. |
| `timeoutMs` | milliseconds | no limit | How long a widget may take to read. Its tile then says it took too long. |

A value that is not above nought counts as left out. See [`limits`](./limits-and-performance.md#limits).

### `i18n`

| Option | Takes | |
| --- | --- | --- |
| `translations` | `{ [language]: { [english]: string } }` | What each English text is in the admin's other languages. `STRINGS` lists what the widgets say. |
| `plurals` | `{ [language]: { [one]: { one, few, other, … } } }` | What is counted, under what it is called for one in English. `PLURALS` lists what the widgets count. |
| `translate` | `(language, text, vars?) => string` | A dictionary of the project's own. Instead of `translations`. |
| `plural` | `(language, count, one, many) => string` | "1 task", "3 tasks" the project's own way. Instead of `plurals`. |
| `locale` | `(language) => string` | What dates and numbers are formatted with: `'hr-HR'`. The language itself where it is left out. |

See [languages, time and numbers](./configuration.md#languages-time-and-numbers).

### `views`

Each view is asked for by its name, with `as`.

| Option | Takes | |
| --- | --- | --- |
| `kind` | `'figure' \| 'list' \| 'chart'` | The kind of widget it draws. |
| `label` | a label | What "Display" in the drawer calls it. |
| `Component` | component path | `'src/components/Gauge.tsx#Gauge'`. It is handed `FigureViewProps`, `ListViewProps` or `ChartViewProps`. |

A view named like one the plugin already has for that kind (see [how a widget is drawn](#how-a-widget-is-drawn)) is
drawn in its place. See [a view](./advanced.md#a-view).

## Ready-made widgets

```ts
figure(source, { … })
list(source, { … })
chart(source, { … })
widget('slug', { label, Component, … })
```

`source` is a [declared source](#source) or a collection's slug. Everything in the braces may be left out. The
slug may also come first, as before 0.7: `figure('sold', orders, { … })`.

### What `figure`, `list` and `chart` all take

| Option | Takes | Where it is left out | | See |
| --- | --- | --- | --- | --- |
| `slug` | `string` | the label in small letters, or what it shows | What Payload keeps the widget by, and `data-widget` in a stylesheet. Say it for a widget that is to stay put whatever it is called. | [Ready-made widgets](./configuration.md#ready-made-widgets) |
| `label` | `string \| { [language]: string }` | what it shows: "Orders · unpaid · total" | What the tile is called. | [Ready-made widgets](./configuration.md#ready-made-widgets) |
| `filter` | one of the source's filters | all of its records | Which records. | [What all of them take](./configuration.md#what-all-of-them-take) |
| `where` | a filter | | Which records, as Payload filters them anywhere. On top of `filter`. | [Where and dates](./where-and-dates.md#filters) |
| `access` | Payload's `Access` | whoever its source is for | Who it is for. A `Where` in place of `true` leaves it only those records. | [Who sees what](./user-widgets-and-access.md#who-sees-what) |
| `home` | `boolean \| Access` | whoever it is for | Who starts with it on their dashboard. `false` is nobody: it is then only there to be added. | [Who sees what](./user-widgets-and-access.md#who-sees-what) |
| `width` | `'x-small' \| 'small' \| 'medium' \| 'large' \| 'x-large' \| 'full'` | `'x-small'` for a figure; `'medium'` for the rest, `'full'` for one alone | How wide it starts out. | [The starting layout](./configuration.md#the-starting-layout) |
| `action` | `{ label, href }` | | A link of your own in the head of the tile. | [What all of them take](./configuration.md#what-all-of-them-take) |
| `after` | component path | | Something of your own drawn under what the widget shows. It is handed `req`, `widgetSlug` and `widgetData`. | [What all of them take](./configuration.md#what-all-of-them-take) |

A figure and a chart also take:

| Option | Takes | Where it is left out | | See |
| --- | --- | --- | --- | --- |
| `period` | a [period](#periods) | `'all'` | Which records by date. | [Periods](./where-and-dates.md#periods) |
| `date` | field path | the source's own date | The date the period goes by. | [Which date a period goes by](./where-and-dates.md#which-date-a-period-goes-by) |
| `from`, `to` | `'YYYY-MM-DD'` or a [moment](#moments) | open | The first and the last day. Given without a `period`, they are the period. | [Periods](./where-and-dates.md#periods) |
| `overrideAccess` | `boolean` | `false` | Read with the server's access in place of the person's own. Needs an `access`, here or on its source. | [A total of what somebody may not open](./user-widgets-and-access.md#a-total-of-what-somebody-may-not-open) |

### `figure`

| Option | Takes | Where it is left out | | See |
| --- | --- | --- | --- | --- |
| `measure` | a measure by name, a number field, or `{ sum \| avg \| min \| max: field or formula, format?, currency? }` | how many there are | What the figure is. | [Figures](./configuration.md#figures) |
| `compare` | `'previous' \| 'year'` | | Also read for the period before, or for the same days a year before. Needs a period that has a beginning. | [Figures](./configuration.md#figures) |
| `goal` | `number` | | What it is set against, in what the measure counts. | [Figures](./configuration.md#figures) |
| `tone` | `{ warn?, bad? }`, each `{ above: n }` or `{ below: n }` | what its filter says | When it needs attention (`warn`) and when it is urgent (`bad`), by its number. The number itself counts; urgent has the last word. | [Figures](./configuration.md#figures) |
| `as` | `'number' \| 'progress' \| 'sparkline'`, or a view of your own | `'number'` | How it is drawn. `'progress'` does not compile without a `goal`. | [How a widget is drawn](#how-a-widget-is-drawn) |
| `note` | `string` | the usual line | The line under the number. It can use `{value}`, `{note}`, with `compare` `{previous}` and `{change}`, with a goal `{goal}`, `{percent}` and `{left}`. | [Figures](./configuration.md#figures) |
| `fields` | Payload's `Field[]` | | Settings of its own in its drawer. A measure reads them from `context.data`. | [Figures](./configuration.md#figures) |
| `data` | `object` | | What those settings start as. | [Figures](./configuration.md#figures) |
| `trusted` | `string[]` | none | With `overrideAccess`: which of `fields` whoever has it may set. | [Settings of a widget read with the server's access](./user-widgets-and-access.md#settings-of-a-widget-read-with-the-servers-access) |

### `list`

A list has no period and no `overrideAccess`.

| Option | Takes | Where it is left out | | See |
| --- | --- | --- | --- | --- |
| `list` | one of the source's lists | the first it declares; `latest` of a collection by its slug | Which list. | [Lists](./configuration.md#lists) |
| `limit` | `number` | 6 | How many rows, 20 at most. | [Lists](./configuration.md#lists) |
| `columns` | `string[]` | none | Fields of the collection: the list is a table of them. | [Lists](./configuration.md#lists) |
| `sort` | `string` | the latest first | The field a table is sorted by, `-` before it for the other way round. | [Lists](./configuration.md#lists) |
| `as` | a view of your own | `'rows'` | How it is drawn. | [A view](./advanced.md#a-view) |

### `chart`

| Option | Takes | Where it is left out | | See |
| --- | --- | --- | --- | --- |
| `measure` | as of a figure, or several: `['revenue', 'count']` | how many there are | What is drawn. Several are a series each. | [Charts](./charts.md) |
| `by` | `'time'` or one of the source's groups | | Over time, or split by a field. | [Charts](./charts.md) |
| `every` | `'day' \| 'week' \| 'month'` | a day up to two months, a month beyond | Over time, what a bar stands for. | [Charts](./charts.md) |
| `series` | another of the source's groups | | A series for each of what is in another field: the five there is most of, and the rest as "Other". Not together with several measures. | [Several series](./charts.md#several-series) |
| `currency` | `'USD'` | the project's, or the one most records are in | The currency a chart of money is drawn in. | [Money](./charts.md#money) |
| `as` | `'bars' \| 'columns' \| 'line' \| 'area' \| 'donut' \| 'share'`, or a view of your own | `'bars'` | How it is drawn. | [How a widget is drawn](#how-a-widget-is-drawn) |

### `widget`

A widget that is all your own: `widget('shortcuts', { label: 'Shortcuts', Component: '…' })`. The slug comes
first and is required. See [a widget that is all your own](./advanced.md#a-widget-that-is-all-your-own).

| Option | Takes | Where it is left out | |
| --- | --- | --- | --- |
| `label` | `string \| { [language]: string }` | required | What it is called. |
| `Component` | component path | required | Any server component: `'src/components/Shortcuts.tsx#Shortcuts'`. |
| `size` | `'tile' \| 'wide'` | `'wide'` | As small as a figure, or as wide as a list. |
| `access` | Payload's `Access` | anybody signed in | Who it is for. The component is kept to them by wrapping it in `gated`. |
| `home` | `boolean \| Access` | whoever it is for | Who starts with it on their dashboard. |
| `width` | as above | `'x-small'` for a tile; `'medium'` or `'full'` for a wide one | How wide it starts out. |
| `fields` | Payload's `Field[]` | | Settings of its own. The component reads them from `widgetData`. |
| `data` | `object` | | What those settings start as. |

## How a widget is drawn

`as` on a widget, and "Display" in the drawer. `VIEWS` lists them with what the drawer calls them.

| Kind | `as` | |
| --- | --- | --- |
| figure | `'number'` | The number alone. The default. |
| figure | `'progress'` | The number with how far towards its `goal` it is. Needs a goal. |
| figure | `'sparkline'` | The number over a line of what it was over the period. |
| list | `'rows'` | Rows. The only one, and the default. |
| chart | `'bars'` | Bars one to a row. The default. |
| chart | `'columns'` | Columns side by side. |
| chart | `'line'` | A line. |
| chart | `'area'` | A line filled under it. Series that add up stand on one another. |
| chart | `'donut'` | Parts of a ring, each with its share. Of one measure split one way: with several series, or anything below nought, it is drawn as bars. |
| chart | `'share'` | Columns that all reach 100%, each series its share of the column. Without several series, or with anything below nought, it is drawn as columns. |
| any | a name under [`views`](#views) | Drawn by a component of your own. |

See [charts](./charts.md) and [figures](./configuration.md#figures).

## Periods

`PERIODS` lists them with what the drawer calls them. See [periods](./where-and-dates.md#periods).

| `period` | |
| --- | --- |
| `'all'` | Any time. The default. |
| `'today'` | Today. |
| `'past'` | Before today. |
| `'upcoming'` | From today on. |
| `'week'`, `'month'`, `'quarter'`, `'year'` | This week, month, quarter or year. |
| `'lastMonth'`, `'lastYear'` | The whole of the month or the year before this one. |
| `'last7'`, `'last30'`, `'last90'` | The last 7, 30 or 90 days. |
| `'last12'` | The last 12 months. |
| `'custom'` | Between `from` and `to`. Either may be left out. |

`compare` needs a period that has a beginning: not `'all'`, `'past'` or `'upcoming'`, and `'custom'` only with a
`from`.

## Moments

A date in a `where`, a `from` or a `to` can be a moment by name, which is always the one that is now. See
[moments](./where-and-dates.md#moments).

| Moment | |
| --- | --- |
| `'now'` | This instant. |
| `'today'`, `'tomorrow'`, `'yesterday'` | The start of that day. |
| `'startOfWeek'`, `'startOfMonth'`, `'startOfYear'` | The start of the one that is now. |
| any of them `+` or `-` a count and `d`, `w`, `m` or `y` | Moved by days, weeks, months or years: `'today+7d'`, `'startOfMonth-1m'`. |

## Formats

What a measure's `format`, a field's hint and `sum(…)` take. See [formats](./sources-and-measures.md#formats).

| `format` | Kept as | Written as |
| --- | --- | --- |
| `'number'` | 12300 | 12,300 |
| `'compact'` | 12300 | 12.3K |
| `'money'` | 1250.5 | €1,250.50 |
| `'hours'` | 150, minutes | 2.5 h |
| `'duration'` | 150, minutes | 2h 30m |
| `'percent'` | 42 | 42% |
| `'share'` | 0.42 | 42% |
| `{ unit: 'kg', digits: 1 }` | 12.25 | 12.3 kg. One digit after the point where `digits` is left out. |

## `source`

```ts
const orders = source('orders', { label, access, aliases, discover, draft, date, dates, filters, measures, lists, groups, scopes })
```

The first argument is the collection's slug. See [declaring a source](./sources-and-measures.md#declaring-a-source).

| Option | Takes | Where it is left out | |
| --- | --- | --- | --- |
| `label` | a label | the collection's own | What the source is called. |
| `access` | Payload's `Access` | whoever the collection lets read it | [Who it is for](./user-widgets-and-access.md#who-sees-what). A `Where` leaves its widgets only those records. |
| `aliases` | `string[]` | | The names it was kept under before. A widget set up under one of them keeps working. |
| `discover` | `boolean` | `true` | `false` to have only what is declared here. Otherwise [what the plugin finds](./sources-and-measures.md#what-is-found-by-itself) is there too. |
| `draft` | `boolean` | | The collection keeps drafts: the latest version of each is read. |
| `date` | field path | `createdAt` | The date a period and a chart over time [go by](./where-and-dates.md#which-date-a-period-goes-by). |
| `dates` | `{ [field]: label }` | | The other dates a widget can go by, each with what to call it. |
| `filters` | `{ [name]: filter }` | | Which records are worth looking at. [Below](#a-filter). |
| `measures` | `{ [name]: measure }` | `count` | What can be told about a set of records. `count` is always there. [Below](#a-measure). |
| `lists` | `{ [name]: rows(…) }` | | Short lists. [Below](#a-list). |
| `groups` | `{ [field]: label }` | | The fields a chart can be split by, each with what to call it. |
| `scopes` | `{ [name]: id => Where }` | | How to narrow it to one of something: `{ customer: id => ({ customer: { equals: id } }) }`. |

### A filter

| Option | Takes | Where it is left out | |
| --- | --- | --- | --- |
| `label` | a label | its key in words | What it is called. |
| `where` | a filter, or `context => filter` | required | Which records. A function is for what depends on who is looking: `({ as }) => ({ assignee: { equals: as.user.id } })`. It may give a filter, conditions that all hold, or `anyOf([…], […])`. What the types cannot follow goes through [`raw(…)`](./where-and-dates.md#what-the-types-cannot-follow). |
| `note` | see [below](#a-filters-note) | | What a count of it says under the number: how many of them are in another filter. |
| `remark` | `({ context, found, selection, source }) => { note?, tone? }` | | The same, worked out. In place of `note`. May be async. |

### A filter's `note`

See [what a count says under it](./sources-and-measures.md#what-a-count-says-under-it).

| Option | Takes | Where it is left out | |
| --- | --- | --- | --- |
| `count` | another of the source's filters | required | What is counted, within what the widget shows. |
| `whole` | `boolean` | `false` | `true` to count it in the whole source instead. |
| `some` | `string` | required | Said where there are some, with `{count}`. |
| `none` | `string` | nothing | Said where there are none. |
| `empty` | `string` | what `none` says | Said where the widget itself found nothing. |
| `tone` | `'calm' \| 'warn' \| 'bad'` | `'calm'` | How the tile is doing where there are some. |

### A measure

| Written as | | See |
| --- | --- | --- |
| `{ sum \| avg \| min \| max: field or formula, format?, currency?, label?, filter? }` | In place. `currency` is the field that holds a record's currency; `filter` keeps it to one of the source's filters, whatever the widget's own. | [Declaring a source](./sources-and-measures.md#declaring-a-source) |
| `sum(label, field, format, { currency?, note?, of?, select? })` | A field added up. `note` is what its records are called, `['entry', 'entries']`. `of` is what a record counts as: a formula, or a function of the record, with what else it reads in `select`. | [A measure written out](./sources-and-measures.md#a-measure-written-out) |
| `count(label?)` | How many there are, under a label of your own. | [A measure written out](./sources-and-measures.md#a-measure-written-out) |
| `reckoned(label, amount, { filter? })` | What `sum` is made of. `amountOf(of, format, how?, currency?)` makes the `amount`. | [A measure written out](./sources-and-measures.md#a-measure-written-out) |
| `{ label, filter?, read }` | Anything at all. `read: async ({ context, selection, source }) => ({ value, note?, tone?, href?, amount? })`. | [A measure written out](./sources-and-measures.md#a-measure-written-out) |

What a `read` and a `remark` can call with what they are handed:

| | |
| --- | --- |
| `records(asked, select, { limit?, sort? })` | Every record of the selection, with only the fields asked for. |
| `counted(asked, selection?)` | How many records there are, or how many of another selection: `counted(asked, asked.selection.and({ … }))`. |
| `asked.selection.and(…)` | The same records, narrowed by more conditions. |
| `asked.context` | Who asks and how things are said to them: see [the context](./advanced.md#the-context). |

### A list

`rows(label, { … })`. See [a list](./sources-and-measures.md#a-list).

| Option | Takes | Where it is left out | |
| --- | --- | --- | --- |
| `select` | field names | required | The fields a row is made of. `doc` in `row` has these and no others. |
| `sort` | a field, with `-` before it for the other way round | required | What the records are sorted by. |
| `row` | `(doc, context) => ({ title, detail, late? })` | required | What a row says. A `late` one is drawn as urgent. |
| `empty` | `string` | required | What it says where there are none. |
| `filter` | one of the source's filters | | Kept to that filter, whatever the widget's own. |
| `more` | `context => ({ add?, quick? })` | | `add: { href, label }` is a link to a new one. `quick: { slug, field?, data?, placeholder }` is a box that adds one by a single field. |

A list written out is `{ label, filter?, read }`, with `read: async ({ context, selection, source, limit }) => …`.

### Formulas

Wherever a measure names a field it can be given a formula. See [formulas](./sources-and-measures.md#formulas).

| A formula is | It comes to |
| --- | --- |
| a number, `60` | itself |
| a number field by its path, `'price'` | what the record has there |
| `{ add: [a, b, …] }`, `{ multiply: [a, b, …] }` | all of them added, or multiplied |
| `{ subtract: [a, b] }`, `{ divide: [a, b] }` | one less the other; one by the other |
| `{ first: [a, b, …] }` | the first field of them that has something in it |
| `{ when: test, then: a, else: b }` | `a` for a record the test holds of, `b` for any other |

## Hints on a collection or a field

Under `custom.widgets`. See [hints](./sources-and-measures.md#hints-on-a-collection-or-a-field).

| On | Takes | |
| --- | --- | --- |
| a collection | `false` | Not a source at all. |
| a collection | `{ label?, date?, access? }` | What it is called, the date its periods go by, and who it is for. |
| a field | `false` | Left out. |
| a field | `{ format?, currency? }` | How the number is written, and the field that holds a record's currency. |

## The data alone

```ts
const figure = await readFigure(req, source, { … })
const list = await readList(req, source, { … })
const chart = await readChart(req, source, { … })
```

`source` is a declared source or a name. Each reads as whoever makes the request. See
[the data alone](./headless.md#the-data-alone).

| Option | For | |
| --- | --- | --- |
| `filter`, `where`, `period`, `date`, `from`, `to` | all | As of a [ready-made widget](#what-figure-list-and-chart-all-take). |
| `scope` | all | `{ [name]: id }`: only what belongs to one of something, as the source's `scopes` call it. |
| `access` | all | Who it is for, on top of who its source is for. |
| `overrideAccess` | `readFigure`, `readChart` | Read with the server's access. Say who it is for with `access`. |
| `measure`, `compare`, `goal`, `note`, `tone` | `readFigure` | As of a [`figure`](#figure). |
| `as` | `readFigure` | `'sparkline'` to have what it was over time as well, as `series`. |
| `data` | `readFigure` | The settings a measure reads from `context.data`. |
| `list`, `limit`, `columns`, `sort` | `readList` | As of a [`list`](#list). |
| `measure`, `by`, `every`, `series` | `readChart` | As of a [`chart`](#chart). |

| | Gives |
| --- | --- |
| `readFigure` | `{ value, amount?, note?, tone?, href? }`, and where asked for `previous`, `trend`, `goal` and `series`. |
| `readList` | `{ rows, note, tone, empty, href, add?, quick? }`. |
| `readChart` | `{ bars, note, empty, href? }`, and where there are several `series` and `stacked`. |

| Thrown | Where |
| --- | --- |
| `Unavailable` | The source is not for whoever asks, or nobody is signed in. |
| `Misconfigured` | What is picked is not there. What is wrong is in `problems`. See [errors](./errors.md#in-code-of-your-own). |
| `TimedOut` | The read took longer than `limits.timeoutMs`. |

## Components

From `payload-plugin-widgets/rsc`. All are server components.

### `Figure`, `Records` and `Chart`

The three kinds for any page. The list is `Records`; there is no `List` component. See
[on any other page](./headless.md#on-any-other-page).

```tsx
<Chart req={req} source={orders} measure="revenue" by="time" scope={{ customer: id }} />
```

| Prop | Takes | |
| --- | --- | --- |
| `req` | `PayloadRequest` | Who is looking. Required. |
| `source` | a declared source, or a name | Required. |
| what its `read*` takes | | See [the data alone](#the-data-alone): `scope`, `access` and `overrideAccess` included. |
| `label` | a label | What the tile is called. Named after what it shows where it is left out. |
| `name` | `string` | What it is found by in a stylesheet, as `data-widget`. |
| `as` | `string` | [How it is drawn](#how-a-widget-is-drawn). |
| `quiet` | `boolean` | Leaves no trace where there is nothing to show or the person may not see it. |
| `owned` | `boolean` | Set up by whoever looks at it: what is wrong is said to them in production too. |
| `action` | `{ label, href }` | A link in the head of the tile. |
| `after` | `ReactNode` | Anything at all under what it shows. |

### The tiles

See [a widget that is all your own](./advanced.md#a-widget-that-is-all-your-own).

| Component | Props | |
| --- | --- | --- |
| `Panel` | `label`, `note`, `tone`, `kind`, `action`, `after`, `name`, `words`, children | The tile alone, around anything of your own. `kind` is its `data-kind`, `'own'` where it is left out. |
| `LinksTile` | `label`, `note`, `links`, `action`, `after`, `name`, children | A row of buttons: `links` of `{ label, href }`, and children for a button that is not a link. |
| `NoteTile` | `label`, `text`, `link`, `name` | A text, with a link of `{ href, label }`. |
| `Notice` | `label`, `note`, `name`, `kind` | What a tile says where there is nothing to show. `kind` is `'error'`, `'denied'` or `'unset'`. |
| `Tile` | what `readFigure` gives, `label`, `as`, `action`, `after`, `name`, `words` | Your own figure, drawn as the plugin's are. |
| `ListTile` | what `readList` gives, `label`, `api`, `action`, `after`, `name`, `words` | Your own rows. `api` is Payload's API route. |
| `ChartTile` | what `readChart` gives, `label`, `as`, `action`, `after`, `name`, `words` | Your own bars. |

Besides the tiles:

| | |
| --- | --- |
| `gated(Component)` | Keeps a widget of your own to whoever its `access` says it is for. |
| `contextFor(req, data?)` | [The context](./advanced.md#the-context) a measure is read with. |
| `FigureViewProps`, `ListViewProps`, `ChartViewProps` | What a [view](./advanced.md#a-view) is handed. |

## Entries

| | |
| --- | --- |
| `payload-plugin-widgets` | For the Payload config and anything else on the server. It imports no component. |
| `payload-plugin-widgets/rsc` | The server components above. |
| `payload-plugin-widgets/client` | The client components the drawer and the tiles use. Seldom imported. |
| `payload-plugin-widgets/advanced` | Helpers that are less settled, and may change in a minor version. |
| `payload-plugin-widgets/widgets.css` | The stylesheet. |

See [entries](./configuration.md#entries) for what each exports.
