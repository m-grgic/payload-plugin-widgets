import type { Access, CollectionSlug, Config, Field, Payload, PayloadRequest, Where, WidgetWidth } from 'payload'
import type { Sharing } from './share'
import type { Layout } from './layout'
import { sourcesOf } from './discover'
import { once } from './memo'
import type { CacheStore } from './store'
import { accessArgs } from './versions'
import type { Dictionary, Plurals } from './strings'
import { CALCS, labelled, worded } from './types'
import type { AnySource, Compare, Doc, Every, Fields, Format, Label, Narrowing, Numbers, Paths, Period, Reckoned, Source, Tones, Vars, View, VIEWS } from './types'

// What the plugin is given by the project that uses it: the sources, the widgets made of them, and how things are
// said. Everything has a default: without any of it, every collection is a source as its fields describe it.
// Nothing here may import a component: this is read by the Payload config.

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Loose = any

interface Common {
  /**
   * In English, for `translate` in the options to say in the other languages; or in several, by their codes:
   * `{ en: 'Sales', hr: 'Prodaja' }`. Where a figure, a list or a chart has none it is called after what it shows:
   * its source, its filter and its measure.
   */
  label?: Label
  /**
   * Who it is for, asked as Payload asks it of a collection: `({ req }) => req.user?.role === 'admin'`. A filter in
   * place of `true` leaves it only those records. Whoever its source is for where it is left out.
   */
  access?: Access
  /** Who starts with it on their dashboard, where that is fewer than it is for: `false` for nobody, it is then only there to be added. */
  home?: Home
  /**
   * How wide it starts out on a dashboard: `'x-small'`, `'small'`, `'medium'`, `'large'`, `'x-large'` or `'full'`.
   * A figure is `'x-small'` where it is left out, a list or a chart half the row, or all of it where it is the only one.
   */
  width?: WidgetWidth
}

/** Whether somebody starts with a widget on their dashboard: asked as an access is, and anything but a no is a yes. */
export type Home = boolean | Access

interface Elevated {
  /**
   * Read with the server's access in place of the person's own, as the local API has it: a total for people who may
   * not open what it is a total of. It has to say who it is for (`access`, here or on its source), and leads to the
   * list behind it only for those the collection lets read.
   */
  overrideAccess?: boolean
}

/** A link in the head of a tile. */
export interface Action { label: Label; href: string }

interface Slots {
  /** A link of your own in the head of the tile: `{ label: 'Export', href: '/admin/export' }`. A figure is given it under the number. */
  action?: Action
  /**
   * Something of your own drawn under what the widget shows: a component by its path, as Payload takes them
   * (`src/components/Hint.tsx#Hint`). It is handed `req`, `widgetSlug` and `widgetData`.
   */
  after?: string
}

/** How it is drawn: one of the plugin's own ways for its kind, or one the plugin was given under `views`. */
type As<K extends keyof typeof VIEWS> = keyof (typeof VIEWS)[K] | (string & {})

interface Narrowed<S extends CollectionSlug, F extends string> {
  /** One of the source's filters; none is all of its records. */
  filter?: NoInfer<F>
  /**
   * Which of its records, as Payload filters them anywhere: `{ status: { equals: 'open' } }`, with `and` and `or` as
   * needed. On top of `filter`, where both are given. A date can be compared with a moment by name, which is then
   * always the one that is now: `{ dueDate: { less_than: 'today' } }`, `'startOfMonth-1m'`, `'now+7d'` (see `Moment`).
   */
  where?: Narrowing<NoInfer<S>>
  period?: Period
  /** The date the period goes by, by its path as a source's `date` is: the source's own where it is left out. */
  date?: Paths<Doc<NoInfer<S>>, string>
  /**
   * The period between two days, the first and the last: each a date (YYYY-MM-DD) or a moment by name, which moves
   * with the day (`from: 'startOfMonth-2m', to: 'yesterday'`). Either may be left out, and `period` need not be said.
   */
  from?: string
  to?: string
}

interface Kept {
  slug: string
  label: Label
  access?: Access
  home?: Home
  width?: WidgetWidth
  data?: Record<string, unknown>
  fields?: Field[]
}

/** A widget out of a source, as the plugin keeps it: made with `figure`, `list` or `chart`. */
export interface SourceWidget extends Kept, Slots {
  kind: 'figure' | 'list' | 'chart'
  /** The source itself, or the collection of one that was found by the plugin. */
  source: AnySource | string
  overrideAccess?: boolean
  /** Of a figure's `fields`, those whoever has it may set where it reads with the server's access (see `trusted` on a figure). */
  trusted?: string[]
  show: { filter?: string; where?: Where; period?: Period; date?: string; from?: string; to?: string; measure?: string | Reckoned | (string | Reckoned)[]; list?: string; limit?: number; columns?: string[]; sort?: string; by?: string; series?: string; currency?: string; every?: Every; as?: string; compare?: Compare; goal?: number; note?: string; tone?: Tones }
}

/** A widget drawn by a component of the project's own: made with `widget`. */
export interface OwnWidget extends Kept {
  kind: 'own'
  Component: string
  size: 'tile' | 'wide'
}

/** A ready-made widget as the plugin keeps it. */
export type Widget = SourceWidget | OwnWidget

/** What a widget is called where it was not given a slug: after what it shows. */
export interface Named {
  /**
   * What Payload keeps the widget by on everybody's dashboard. Where it is left out it is the label in small
   * letters (`open-tasks` for "Open tasks"), or without a label what the widget shows
   * (`invoices-total-unpaid-month`). It then changes when they do: say it for a widget that is to stay where
   * people put it whatever it comes to be called.
   */
  slug?: string
}

const kebab = (text: string) => text.replace(/([a-z0-9])([A-Z])/g, '$1-$2').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase()

/** One measure as part of a slug: its name, or how it is worked out and of what. */
const measureIn = (measure: unknown): string => {
  if (typeof measure === 'string') return measure
  const how = measure && typeof measure === 'object' ? CALCS.find(calc => calc in measure) : undefined
  const of = how ? (measure as Record<string, unknown>)[how] : undefined
  return how ? `${how}-${typeof of === 'string' ? of : 'formula'}` : 'count'
}

const slugOf = (kind: SourceWidget['kind'], source: AnySource | string, show: SourceWidget['show']) => kebab([
  typeof source === 'string' ? source : source.slug,
  ...(kind === 'list' ? [show.list ?? 'list'] : [show.measure ?? 'count'].flat().map(measureIn)),
  show.filter,
  show.period && show.period !== 'all' ? show.period : '',
  kind === 'chart' ? `by-${show.by ?? 'time'}` : '',
  kind === 'chart' && show.series ? `and-${show.series}` : '',
].filter(Boolean).join('-'))

const made = (kind: SourceWidget['kind'], slug: string | undefined, source: AnySource | string, { slug: own, label, access, overrideAccess, trusted, home, width, data, fields, action, after, ...show }: Common & Loose = {}): Widget => ({
  // one without a label is named in `settled`, which knows the sources
  slug: slug ?? own ?? (kebab(typeof label === 'string' ? label : label?.en ?? Object.values(label ?? {})[0] ?? '') || slugOf(kind, source, show)), label: label as Label, kind, source, show,
  ...(access ? { access } : {}), ...(overrideAccess ? { overrideAccess: true } : {}), ...(Array.isArray(trusted) ? { trusted } : {}), ...(home !== undefined ? { home } : {}), ...(width ? { width } : {}), ...(data ? { data } : {}), ...(fields ? { fields } : {}),
  ...(action ? { action } : {}), ...(after ? { after } : {}),
})


/** What `figure`, `list` and `chart` were given, with the slug first or without one. */
const placed = (given: Loose[]): [string | undefined, AnySource | string, Loose] =>
  (given.length > 2 ? [given[0], given[1], given[2]] : [undefined, given[0], given[1]])

/** What a figure takes. Progress is towards a goal, so `as: 'progress'` needs one. */
export type FigureOptions<S extends CollectionSlug = Loose, F extends string = string, M extends string = string> = Common & Named & Slots & Elevated & Narrowed<S, F> & {
  /**
   * How many there are where it is left out. One of the source's measures by name, or one said in place: a number
   * of the collection, or a measure that adds one up, as `sum`, `avg`, `min` or `max` (`{ avg: 'total' }`).
   */
  measure?: M | Reckoned<M | Numbers<S>, Fields<S>>
  /**
   * Also read for the period before, which is as long (`'previous'`), or for the same days a year before (`'year'`):
   * the line under the figure then says how much more or less it is. Needs a period.
   */
  compare?: Compare
  /**
   * What the line under the figure says, in place of the usual: `'{left} to go'`. It can use `{value}`, `{note}`
   * (what it would have said), with `compare` `{previous}` and `{change}`, and with a goal `{goal}`, `{percent}` and `{left}`.
   */
  note?: string
  /**
   * When it needs attention and when it is urgent, by what it comes to: `{ warn: { above: 10 }, bad: { above: 25 } }`,
   * or `{ bad: { below: 3 } }` for what should not run low. The number itself counts, and urgent has the last word.
   */
  tone?: Tones
  /** Settings of its own, with what they start as: a measure reads them from `context.data`. */
  fields?: Field[]
  /**
   * With `overrideAccess`, which of its own `fields` whoever has it on their dashboard may set: only those reach
   * `context.data` as they set them, the rest stay what `data` starts them as. None where it is left out, since what
   * they set would be read with the server's access: `trusted: ['team']`. Only a figure has settings of its own.
   */
  trusted?: string[]
  data?: Record<string, unknown>
} & (
  | {
    /** A number with how far towards its goal it is. */
    as: 'progress'
    /** What it is set against, in what the measure counts: the line under the figure then says how much of it that is. */
    goal: number
  }
  | {
    /** A number, a number with how far towards its goal it is (`'progress'`, with a `goal`), or a number over a line of what it was (`'sparkline'`). */
    as?: As<'figure'>
    /** What it is set against, in what the measure counts: the line under the figure then says how much of it that is. */
    goal?: number
  }
)

/** Where a figure is drawn as progress, the goal it needs; the union above cannot hold that by itself, a view of the project's own being any name. */
type Progress<A> = 'progress' extends A ? { goal: number } : unknown

/**
 * One figure: how many records, or one of a source's measures. Out of a source that is declared, or out of any
 * collection by its slug, which then offers what the plugin finds in it: a sum for each of its number fields.
 *
 *   figure(invoices, { filter: 'unpaid', measure: 'total' })
 *   figure('tasks', { label: 'Open tasks', where: { status: { not_equals: 'done' } } })
 *   figure('tasks', { label: 'Longest task', measure: { max: 'estimatedTime', format: 'hours' } })
 *   figure(invoices, { slug: 'sold', label: 'Sold this month', measure: 'total', period: 'month', compare: 'previous', goal: 5000, as: 'progress' })
 *
 * The slug may also come first, as it did before 0.7: `figure('sold', invoices, { … })`.
 */
export const figure: {
  <S extends CollectionSlug, F extends string, M extends string, const A extends string = never>(source: Source<S, F, M, Loose, Loose, Loose>, show?: FigureOptions<S, F, NoInfer<M>> & { as?: A } & Progress<A>): Widget
  <const S extends CollectionSlug, const A extends string = never>(source: S, show?: FigureOptions<S, never, Numbers<S> | 'count'> & { as?: A } & Progress<A>): Widget
  <S extends CollectionSlug, F extends string, M extends string, const A extends string = never>(slug: string, source: Source<S, F, M, Loose, Loose, Loose>, show: FigureOptions<S, F, NoInfer<M>> & { as?: A } & Progress<A>): Widget
  <const S extends CollectionSlug, const A extends string = never>(slug: string, source: S, show: FigureOptions<S, never, Numbers<S> | 'count'> & { as?: A } & Progress<A>): Widget
} = (...given: Loose[]) => made('figure', ...placed(given))

/** What a list takes: one of the source's lists, the first it declares where none is named. */
export type ListOptions<S extends CollectionSlug = Loose, F extends string = string, L extends string = string> = Common & Named & Slots & { list?: L; filter?: NoInfer<F>; where?: Narrowing<NoInfer<S>>; limit?: number; as?: As<'list'>
  /** Fields of the collection to show as the columns of a table, in place of the list's own rows: `['number', 'status', 'total']`. */
  columns?: string[]
  /** The field a table is sorted by, `-` before it for the other way round: `'-total'`. The latest first where it is left out. */
  sort?: string
  /** `'dashboard'` has the list read for the period chosen above the dashboard (see `layout.range`); any other is its own. */
  period?: Period; date?: string; from?: string; to?: string
}

/** The first few rows of one of a source's lists, the first it declares where none is named; of a collection by its slug, its latest records. */
export const list: {
  <S extends CollectionSlug, F extends string, L extends string>(source: Source<S, F, Loose, L, Loose, Loose>, show?: ListOptions<S, F, NoInfer<L>>): Widget
  <const S extends CollectionSlug>(source: S, show?: ListOptions<S, never, 'latest'>): Widget
  <S extends CollectionSlug, F extends string, L extends string>(slug: string, source: Source<S, F, Loose, L, Loose, Loose>, show: ListOptions<S, F, NoInfer<L>>): Widget
  <const S extends CollectionSlug>(slug: string, source: S, show: ListOptions<S, never, 'latest'>): Widget
} = (...given: Loose[]) => made('list', ...placed(given))

/** What a chart takes. */
export type ChartOptions<S extends CollectionSlug = Loose, F extends string = string, M extends string = string, G extends string = string> = Common & Named & Slots & Elevated & Narrowed<S, F> & {
  /** One measure, or several to set side by side: `['revenue', 'costs']`. Each is then a series. */
  measure?: M | Reckoned<M | Numbers<S>, Fields<S>> | (M | Reckoned<M | Numbers<S>, Fields<S>>)[]
  by?: G | 'time'
  /** Over time, what a bar stands for: `'day'`, `'week'` or `'month'`. A day up to two months and a month beyond where it is left out. */
  every?: Every
  /** Another of the source's groups to tell every bar apart by: `by: 'time', series: 'status'`. Each of the five of its values there is most of is then a series, and the rest are one more, "Other". */
  series?: G
  /** The currency a chart of money is drawn in: `'USD'`. The project's where it is left out, or the one most records are in where none is in that. */
  currency?: string
  /** Bars one to a row, columns side by side, a line, an area, a donut, or shares of the whole: `'columns'`. */
  as?: As<'chart'>
}

/** A measure over time, or split by one of the source's groups, as bars unless `as` says otherwise; of a collection by its slug, by any of its selects, checkboxes and relationships. */
export const chart: {
  <S extends CollectionSlug, F extends string, M extends string, G extends string>(source: Source<S, F, M, Loose, G, Loose>, show?: ChartOptions<S, F, NoInfer<M>, NoInfer<G>>): Widget
  <const S extends CollectionSlug>(source: S, show?: ChartOptions<S, never, Numbers<S> | 'count', Fields<S>>): Widget
  <S extends CollectionSlug, F extends string, M extends string, G extends string>(slug: string, source: Source<S, F, M, Loose, G, Loose>, show: ChartOptions<S, F, NoInfer<M>, NoInfer<G>>): Widget
  <const S extends CollectionSlug>(slug: string, source: S, show: ChartOptions<S, never, Numbers<S> | 'count', Fields<S>>): Widget
} = (...given: Loose[]) => made('chart', ...placed(given))

/**
 * A widget that is all your own: any server component, as Payload takes them. Here it is given a place in the
 * starting layout and a label in every language of the admin like the rest; wrapped in `gated` (see ./components),
 * it is also kept to whoever its `access` says it is for.
 *
 *   widget('shortcuts', { label: 'Shortcuts', Component: 'src/components/Shortcuts.tsx#Shortcuts' })
 */
export const widget = (slug: string, { label, access, home, width, Component, size = 'wide', fields, data }: Common & {
  label: Label
  Component: string
  /** As small as a figure, or as wide as a list. */
  size?: 'tile' | 'wide'
  /** Its settings, with what they start as: the component reads them from `widgetData`. */
  fields?: Field[]
  data?: Record<string, unknown>
}): Widget => ({
  slug, label, kind: 'own', Component, size,
  ...(access ? { access } : {}), ...(home !== undefined ? { home } : {}), ...(width ? { width } : {}), ...(data ? { data } : {}), ...(fields ? { fields } : {}),
})

/** The sources as they are given: a collection by its slug may be left out with `false`, but only a collection can. */
export type Sources = Record<string, AnySource | boolean | undefined>
type SourcesOf<G> = { [K in keyof G]: K extends CollectionSlug ? AnySource | boolean | undefined : AnySource | undefined }

export interface Options<G extends Sources = Sources> {
  /**
   * Every collection is a source by itself, as its fields describe it. Here one is left out with `false`, or
   * declared with `source(…)` for what cannot be found: `{ media: false, invoices }`. A declared one is kept by the
   * name it is given here; renaming it leaves the widgets set up with it saying they are not set up. With the
   * generated types, `false` is only taken for a collection there is.
   */
  sources?: G & SourcesOf<G>
  /** `false` to have only the sources that are declared. */
  discover?: boolean
  /**
   * A widget, or a source, set up with what is not there stops the config from being built, and so does Payload
   * where that only shows once it has settled the collections (a field a plugin adds later, say). `false` to have
   * it only said in the log as Payload starts, as before 0.6. `true` where it is left out.
   */
  strict?: boolean
  /** The ready-made widgets, in the order they are laid out: `figure(…)`, `list(…)`, `chart(…)`, and `widget(…)` for one of your own. */
  widgets?: Widget[]
  /**
   * How the dashboard somebody starts with is laid out: `{ collections: false }` leaves out Payload's cards of every
   * collection, `{ order: 'given' }` keeps the order of `widgets`, and `arrange` has the last word. Each widget says
   * its own `width`. An `admin.dashboard.defaultLayout` of the project's own is used instead of all of it.
   */
  layout?: Layout
  /**
   * Ways of your own to draw a widget, by the name a widget asks for one with (`as: 'funnel'`); whoever sets one up
   * in its drawer is offered them under "Display".
   *
   *   views: { funnel: { kind: 'chart', label: 'A funnel', Component: 'src/components/Funnel.tsx#Funnel' } }
   */
  views?: Record<string, View>
  /** Only where the admin speaks more than English. */
  i18n?: {
    /** Everything is written in English: this is what it is in the admin's other languages, by language (see `STRINGS`). */
    translations?: Record<string, Dictionary>
    /** What is counted, by language, under what it is called for one in English: `{ hr: { record: { one: 'zapis', few: 'zapisa', other: 'zapisa' } } }`. */
    plurals?: Record<string, Plurals>
    /** For a project with a dictionary of its own: says a text in a language, with `{name}` filled from `vars`. Instead of `translations`. */
    translate?: (language: string, text: string, vars?: Vars) => string
    /** "1 task", "3 tasks" the project's own way. Instead of `plurals`. */
    plural?: (language: string, count: number, one: string, many: string) => string
    /** What dates and numbers are formatted with in a language: `hr-HR`. The language itself where it is left out. */
    locale?: (language: string) => string
  }
  /** Where a day starts and ends: `Europe/Zagreb`. UTC where it is left out. */
  timeZone?: string
  /** The day a week starts on, for `startOfWeek` in a filter: 0 for Sunday to 6 for Saturday. Monday where it is left out. */
  weekStartsOn?: 0 | 1 | 2 | 3 | 4 | 5 | 6
  /** The currency of amounts that do not say theirs, and the one charts are drawn in. EUR where it is left out. */
  currency?: string
  /**
   * Only where a number is not written the way the locale has it: every amount, number and count of hours a widget
   * shows goes through here. What it leaves alone (returns nothing for) is written as usual.
   *
   *   format: (value, { style, currency }) => style === 'money' ? `${value.toFixed(2)} ${currency}` : undefined
   */
  format?: (value: number, as: { style: Format; locale: string; currency?: string }) => string | undefined
  /**
   * A sum, an average and a chart of a field are added up by the database where it is Postgres, and where that
   * comes to what reading the records would. `'records'` to have them always read record by record instead.
   */
  sums?: 'database' | 'records'
  /**
   * The buttons in the head of a list and a chart: `refresh` reads it again, `download` hands what it shows to a
   * spreadsheet as CSV. `false` for neither, or one of the two left out by name: `{ download: false }`.
   */
  tools?: boolean | { refresh?: boolean; download?: boolean }
  /**
   * For how many seconds what a figure and a chart read is kept, for each person apart: the dashboard then asks
   * the database once for as many times as it is opened. Forgotten when a record of the collection changes.
   * Nothing is kept where it is left out. It is kept in the memory of the server; with a store of your own, a Redis
   * or a KV, wherever every instance of it reaches, which is what serverless hosting needs:
   *
   *   cache: { seconds: 60, store: { get: key => redis.get(key), set: (key, value, seconds) => redis.set(key, value, 'EX', seconds) } }
   */
  cache?: number | { seconds: number; store?: CacheStore }
  /** How much a widget may ask of the database. */
  limits?: Limits
  /**
   * The widgets anybody can set up in the dashboard's drawer: a figure, a list and a chart of any source that is for
   * them. `false` for none (the ready-made ones stay), or only some: `{ kinds: ['figure'], sources: ['invoices'],
   * access: ({ req }) => req.user?.role === 'admin' }`. All of them for everybody where it is left out.
   */
  userWidgets?: false | UserWidgets
  /**
   * A page of the admin, at `/admin/widgets`, that lists what the plugin made of all this: every source with the
   * names of its filters, measures, lists, groups and scopes, the ready-made widgets and the settled options. Names
   * and labels only, never a record. There while developing where it is left out, and not in production; `true` to
   * have it there as well, for whoever may use the admin, or an access of your own, asked as Payload asks one:
   * `({ req }) => req.user?.role === 'admin'`. `false` for never.
   */
  inspector?: boolean | Access
}

/** How much a widget may ask of the database, so that one set up carelessly cannot hold up the rest. */
export interface Limits {
  /** How many records a widget reads at most where they are read one by one: 20000 where it is left out. */
  records?: number
  /**
   * How many values of a field a tally keeps apart at most, the rest counted together as one: 1000 where it is left
   * out. A chart only ever draws its first few of them, and has the database keep no more than that.
   */
  groups?: number
  /**
   * In milliseconds, how long a widget may take to read: its tile then says it took too long, and the others are
   * drawn as ever. On Postgres the database is told to give up as well. No limit where it is left out.
   */
  timeoutMs?: number
}

/** Which of the widgets set up in the drawer there are, and for whom. */
export interface UserWidgets {
  /**
   * Who may have them on their dashboard, asked for every request: a widget set up by somebody it no longer lets
   * shows nothing. A Payload `Access`, so the one a collection has can be given as it is; a `Where` it answers with
   * counts as a yes, there being no one record to hold it against.
   */
  access?: Access
  /** Which kinds are offered: all three where it is left out. */
  kinds?: Array<'figure' | 'list' | 'chart'>
  /** Which sources they may be of, by the name a source is given or its collection: any where it is left out. */
  sources?: string[]
  /**
   * Who may share a widget they set up with the others, and take one back: `({ req }) => req.user?.role === 'admin'`,
   * or `{ access, with }` where not everybody is to have them. Nobody where it is left out, and nothing is added
   * then. With it the plugin adds a collection, `widgets-shared`, which a database with a schema needs a migration
   * for. A shared widget is read for whoever looks, with their access.
   */
  share?: Access | Sharing
}

/** How things are said to whoever makes a request. */
export interface Words {
  t: (text: Label, vars?: Vars) => string
  plural: (count: number, one: string, many: string) => string
  locale: string
}

/** The options with every default filled in: what the components read. */
export interface Settings {
  sources: Record<string, AnySource>
  widgets: Widget[]
  views: Record<string, View>
  layout: Layout
  words: (req: PayloadRequest) => Words
  /** What a widget, a field or a choice is called in each of the admin's languages. */
  label: (english: Label) => Label
  timeZone: string
  weekStartsOn: number
  currency: string
  /** A number as it is shown: an amount in a currency, a plain number, hours, or any other way a `Format` says. */
  format: (value: number, style: Format, locale: string, currency?: string) => string
  sums: 'database' | 'records'
  tools: { refresh: boolean; download: boolean }
  /** In seconds; nought for nothing kept. */
  cache: number
  /** Where it is kept, where that is not the memory of the server. */
  store?: CacheStore
  /** Only what was given: each has its default where it is read (see `Limits`). */
  limits: Limits
  /** `false` for none; otherwise what they are kept to, nothing for all of them. */
  userWidgets: false | UserWidgets
  /** The names of the sources that were declared; the others were found in the collections. */
  declared: string[]
  /** The page that lists all of this: `false` for none, `true` for whoever may use the admin, or whoever an access lets. */
  inspector: boolean | Access
}

const fill = (text: string, vars?: Vars) => (vars ? text.replace(/\{(\w+)\}/g, (whole, key) => (key in vars ? String(vars[key]) : whole)) : text)

export const settled = (options: Options, config: Config): Settings => {
  const { i18n = {} } = options
  const translate = i18n.translate ?? ((language, text, vars) => fill(i18n.translations?.[language]?.[text] ?? text, vars))
  const counted = (language: string, count: number, one: string, many: string) => {
    const forms = i18n.plurals?.[language]?.[one]
    if (!forms) return `${count} ${count === 1 ? one : many}`
    return `${count} ${forms[new Intl.PluralRules(language).select(count)] ?? forms.other ?? many}`
  }
  const languages = Object.keys(config.i18n?.supportedLanguages ?? {})
  const sources = sourcesOf(options.sources, config, options.discover !== false)
  // what is already in several languages is said in the one asked for; failing that its English is translated like the rest
  const sayIn = (language: string) => (text: Label, vars?: Vars) => (typeof text === 'string' ? translate(language, text, vars)
    : text[language] ? fill(text[language], vars)
      : text.en ? translate(language, text.en, vars) : fill(Object.values(text)[0] ?? '', vars))
  /** A widget that was given no label, called after what it shows, as its tile is where it is drawn without one. */
  const named = (widget: Widget): Widget => {
    if (widget.label || widget.kind === 'own') return widget
    const { show } = widget
    const source = typeof widget.source === 'string' ? sourceCalled(sources, widget.source) : widget.source
    if (!source) return { ...widget, label: worded(widget.slug) }
    const part = widget.kind === 'list' ? source.lists?.[show.list ?? Object.keys(source.lists ?? {})[0] ?? '']
      : typeof show.measure === 'string' ? source.measures[show.measure] : undefined
    const filter = source.filters[part?.filter ?? show.filter ?? '']
    const split = widget.kind === 'chart' && show.by && show.by !== 'time' ? (source.groups as Record<string, Label> | undefined)?.[show.by] : undefined
    const whole = source.label ?? labelled((config.collections ?? []).find(collection => collection.slug === source.slug)?.labels?.plural, source.slug)
    const parts = [filter?.label, part && !('counts' in part && part.counts) ? part.label : undefined].filter((label): label is Label => !!label)
    const title = (language: string) => {
      const t = sayIn(language)
      return [t(whole), ...parts.map(label => t(label).toLowerCase()), ...(split ? [t('by {what}', { what: t(split).toLowerCase() })] : [])].join(' · ')
    }
    const several = languages.length > 0 && (!!i18n.translate || !!i18n.translations || [whole, ...parts, split].some(label => label && typeof label !== 'string'))
    return { ...widget, label: several ? Object.fromEntries(languages.map(language => [language, title(language)])) : title('en') }
  }
  return {
    sources,
    widgets: (options.widgets ?? []).map(named),
    views: options.views ?? {},
    layout: options.layout ?? {},
    words: req => {
      const language = req.i18n?.language || 'en'
      return {
        t: sayIn(language),
        plural: (count, one, many) => i18n.plural?.(language, count, one, many) ?? counted(language, count, one, many),
        locale: i18n.locale?.(language) ?? language,
      }
    },
    label: english => (typeof english !== 'string' ? english : (i18n.translate || i18n.translations) && languages.length ? Object.fromEntries(languages.map(language => [language, translate(language, english)])) : english),
    timeZone: options.timeZone ?? 'UTC',
    weekStartsOn: options.weekStartsOn ?? 1,
    currency: (options.currency ?? 'EUR').toUpperCase(),
    sums: options.sums ?? 'database',
    tools: options.tools === false ? { refresh: false, download: false } : { refresh: true, download: true, ...(options.tools === true ? {} : options.tools) },
    cache: Math.max(0, Number(typeof options.cache === 'object' ? options.cache?.seconds : options.cache) || 0),
    ...(typeof options.cache === 'object' && options.cache?.store ? { store: options.cache.store } : {}),
    // what is not a number above nought is as if it were left out
    limits: Object.fromEntries(Object.entries(options.limits ?? {}).filter(([, value]) => Number(value) > 0).map(([key, value]) => [key, key === 'timeoutMs' ? Number(value) : Math.max(1, Math.floor(Number(value)))])),
    userWidgets: options.userWidgets === false ? false : options.userWidgets ?? {},
    declared: Object.entries(options.sources ?? {}).flatMap(([name, source]) => (source && typeof source === 'object' ? [name] : [])),
    // while developing unless it says otherwise; in production only where it is asked for
    inspector: options.inspector ?? process.env.NODE_ENV !== 'production',
    format: (value, style, locale, currency) => {
      const own = options.format?.(value, { style, locale, ...(currency ? { currency } : {}) })
      if (own !== undefined) return own
      if (style === 'money') return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(value)
      if (style === 'compact') return new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 }).format(value)
      if (style === 'percent' || style === 'share') return new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 }).format(style === 'share' ? value : value / 100)
      if (style === 'duration') {
        // what is kept in minutes, as hours and what is left of them: "2h 30m", "45m"
        const minutes = Math.round(Math.abs(value))
        const part = (count: number, unit: string) => new Intl.NumberFormat(locale, { style: 'unit', unit, unitDisplay: 'narrow' }).format(count)
        const said = [...(minutes >= 60 ? [part(Math.floor(minutes / 60), 'hour')] : []), ...(minutes % 60 || minutes < 60 ? [part(minutes % 60, 'minute')] : [])].join(' ')
        return value < 0 ? `−${said}` : said
      }
      if (typeof style === 'object') return `${value.toLocaleString(locale, { maximumFractionDigits: style.digits ?? 1 })} ${style.unit}`
      // hours as the language writes them: "14 hr", "14 h", "14 Std."
      return value.toLocaleString(locale, { maximumFractionDigits: 1, ...(style === 'hours' ? { style: 'unit', unit: 'hour', unitDisplay: 'short' } : {}) })
    },
  }
}

/** Where the settings are kept in the Payload config, for the components to find them by. */
export const KEY = 'widgets'

export const settingsOf = (payload: Payload): Settings => {
  const found = (payload.config.custom as Record<string, unknown> | undefined)?.[KEY]
  if (!found) throw new Error('The widgets plugin is not in the Payload config: add widgetsPlugin() to its plugins')
  return found as Settings
}

/**
 * What a widget somebody set up kept, said in the names of today: where the source it names has been renamed and
 * says so in its `aliases`, its name and every choice kept as `source.name` are the new one's.
 */
export const renamed = (sources: Record<string, AnySource>, data: Record<string, unknown>): Record<string, unknown> => {
  const was = typeof data.source === 'string' ? data.source : undefined
  if (!was || sources[was]) return data
  const now = Object.entries(sources).find(([, source]) => source.aliases?.includes(was))?.[0]
  if (!now) return data
  return Object.fromEntries(Object.entries(data).map(([key, value]) =>
    [key, key === 'source' ? now : typeof value === 'string' && value.startsWith(`${was}.`) ? `${now}${value.slice(was.length)}` : value]))
}

/** A source by the name it is kept under, or by its collection. */
export const sourceCalled = (sources: Record<string, AnySource>, name: string): AnySource | undefined =>
  sources[name] ?? Object.values(sources).find(source => source.slug === name)

/** Whether the collection of a source lets whoever makes the request read it at all. */
export const readable = (req: PayloadRequest, source: AnySource): Promise<boolean> => once(req, ['readable', source.slug], async () => {
  const read = req.payload.collections[source.slug as CollectionSlug]?.config.access.read
  try {
    return !!req.user && !!read && !!(await read(accessArgs(req, source.slug)))
  } catch {
    return false
  }
})

/** What a widget adds to who its source is for. */
export interface Gate { access?: Access; overrideAccess?: boolean }

/**
 * What somebody is let see of a source: nothing, or its records, narrowed by whatever filters stood in place of a
 * yes. The collection is asked first, unless it is read with the server's access; then the source, then the widget.
 */
// asked once a request for each source and widget: a dashboard asks it of each widget more than once
export const accessTo = (req: PayloadRequest, source: AnySource, gate: Gate = {}): Promise<Where[] | false> =>
  once(req, ['access', source, gate.access, !!gate.overrideAccess], () => accessOnce(req, source, gate))

const accessOnce = async (req: PayloadRequest, source: AnySource, gate: Gate): Promise<Where[] | false> => {
  if (!req.user) return false
  try {
    if (!gate.overrideAccess && !await readable(req, source)) return false
    const narrowed: Where[] = []
    for (const access of [source.access, gate.access]) {
      const answer = access ? await access(accessArgs(req, source.slug)) : true
      if (!answer) return false
      if (typeof answer === 'object') narrowed.push(answer)
    }
    return narrowed
  } catch {
    return false
  }
}

/** Whether a source is for whoever makes the request. */
export const mayRead = async (req: PayloadRequest, source: AnySource): Promise<boolean> => !!await accessTo(req, source)

/** Whether a ready-made widget is: by its own access and its source's. One of the project's own without any is anybody's. */
export const mayUse = async (settings: Settings, req: PayloadRequest, widget: Widget): Promise<boolean> => {
  if (!req.user) return false
  if (widget.kind === 'own') {
    try {
      // of no collection: it is asked of the widget, by its own slug
      return !widget.access || !!await widget.access(accessArgs(req, widget.slug))
    } catch {
      return false
    }
  }
  const source = typeof widget.source === 'string' ? sourceCalled(settings.sources, widget.source) : widget.source
  return !!source && !!await accessTo(req, source, widget)
}

/** Whether somebody starts with a ready-made widget on their dashboard: it is for them, and it does not say otherwise. */
export const startsWith = async (settings: Settings, req: PayloadRequest, widget: Widget): Promise<boolean> => {
  if (widget.home === false || !await mayUse(settings, req, widget)) return false
  if (typeof widget.home !== 'function') return true
  // asked as its access is: of its source's collection, or of the widget itself where it has none
  const source = widget.kind === 'own' ? undefined : typeof widget.source === 'string' ? sourceCalled(settings.sources, widget.source) : widget.source
  return !!await widget.home(accessArgs(req, source?.slug ?? widget.slug))
}
