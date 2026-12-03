import type { Access, CollectionSlug, DataFromCollectionSlug, Payload, PayloadRequest, Where, WhereField } from 'payload'
import type { readFigure } from './data'
import { at, isFormula, numberOf, pathsIn, type Formula } from './formula'
import { combined, counted, countOf, currencyOf, fetched, made, MANY, recordsOf, tallied } from './tally'
import type { CacheStore } from './store'
import type { Moment } from './when'

export { combined, counted, currencyOf, fetched, MANY }
export type { Compared, Formula, Test } from './formula'

// What a collection offers to the widgets: the sets of its records worth looking at (filters), what can be told about
// a set (measures: a count, a sum, or a figure worked out by a function), short lists, and what it can be split by.
// A widget only picks from this, on the dashboard or on any other page of the admin.
// Nothing here may import a component: the sources are also read by the Payload config.

export type Tone = 'calm' | 'warn' | 'bad'
/** The number a figure turns at: from it up (`above`), or from it down (`below`). The number itself counts. */
export type Bound = { above: number; below?: never } | { below: number; above?: never }
/**
 * When a figure needs attention and when it is urgent, by what it comes to: `{ warn: { above: 10 }, bad: { above: 25 } }`,
 * or `{ bad: { below: 3 } }` for what should not run low. Urgent has the last word where both hold.
 */
export interface Tones { warn?: Bound; bad?: Bound }
const met = (bound: Bound | undefined, value: number) => !!bound && (typeof bound.above === 'number' ? value >= bound.above : typeof bound.below === 'number' && value <= bound.below)
/** The tone a number has under them; nothing where there are none, or no number. */
export const toneAt = (tones: Tones | undefined, value: number | undefined): Tone | undefined =>
  (!tones || (!tones.warn && !tones.bad) || value === undefined || !Number.isFinite(value) ? undefined : met(tones.bad, value) ? 'bad' : met(tones.warn, value) ? 'warn' : 'calm')
export type Kind = 'figure' | 'list' | 'chart'

/** How a widget of each kind is drawn without anything of the project's own, each with what to call it: the first unless said otherwise. */
export const VIEWS = {
  figure: { number: 'A number', progress: 'Progress towards a goal', sparkline: 'A number over a line' },
  list: { rows: 'Rows' },
  chart: { bars: 'Bars', columns: 'Columns', line: 'A line', area: 'An area', donut: 'A donut', share: 'Shares of the whole' },
} as const satisfies Record<Kind, Record<string, string>>

/**
 * A way of the project's own to draw a widget of one kind: a component by its path, as Payload takes them. It is
 * handed what the tile would be made of (see `FigureViewProps`, `ListViewProps` and `ChartViewProps` in ./components).
 */
export interface View { kind: Kind; label: Label; Component: string }
/**
 * How a number is written:
 *
 * - `'number'` as it is, `'compact'` shortened ("12K", "3.4M");
 * - `'money'` as an amount in a currency;
 * - `'hours'` as hours and `'duration'` as hours and minutes ("2h 30m"), both of what is kept in minutes;
 * - `'percent'` as a percentage of what is kept as one (42 is "42%"), `'share'` of what is kept as a part of one (0.42 is "42%");
 * - `{ unit: 'kg' }` with a unit after it, to as many `digits` after the point as it says (one where it is left out).
 */
export type Format = 'number' | 'compact' | 'money' | 'hours' | 'duration' | 'percent' | 'share' | { unit: string; digits?: number }

/** Whether two numbers are written the same way, and so can be drawn against one scale. */
export const sameFormat = (one: Format, other: Format) =>
  (typeof one === 'object' && typeof other === 'object' ? one.unit === other.unit : one === other)
/** How the numbers of many records are made one: added up, their average, the lowest or the highest of them. */
export type Calc = 'sum' | 'avg' | 'min' | 'max'
export const CALCS: readonly Calc[] = ['sum', 'avg', 'min', 'max']
export type Doc<S extends CollectionSlug> = DataFromCollectionSlug<S>
export type Vars = Record<string, number | string>
/** What something is called: in English, for `translate` in the options to say otherwise, or in several languages by their codes, as Payload's own labels are. */
export type Label = string | Record<string, string>
export type Viewer = NonNullable<PayloadRequest['user']>

/**
 * Who something is for, asked the way Payload asks it of a collection, with the same functions: nobody (`false`),
 * everybody (`true`), or only some of the records, as a filter.
 *
 *   access: ({ req }) => req.user?.role === 'admin'
 *   access: ({ req }) => ({ owner: { equals: req.user?.id } })
 */
export type { Access }

export const PERIODS = [
  { label: 'Any time', value: 'all' },
  // what the bar above the dashboard is set to (see `layout.range`); any time where it is set to nothing
  { label: 'The dashboard\'s period', value: 'dashboard' },
  { label: 'Today', value: 'today' },
  { label: 'Before today', value: 'past' },
  { label: 'From today on', value: 'upcoming' },
  { label: 'This week', value: 'week' },
  { label: 'This month', value: 'month' },
  { label: 'This quarter', value: 'quarter' },
  { label: 'This year', value: 'year' },
  { label: 'Last month', value: 'lastMonth' },
  { label: 'Last year', value: 'lastYear' },
  { label: 'The last 7 days', value: 'last7' },
  { label: 'The last 30 days', value: 'last30' },
  { label: 'The last 90 days', value: 'last90' },
  { label: 'The last 12 months', value: 'last12' },
  // between two dates the widget is given; either may be left open
  { label: 'Between two dates', value: 'custom' },
] as const

export type Period = (typeof PERIODS)[number]['value']

/** What a figure is set against: the period before it, which is as long, or the same days a year before. */
export type Compare = 'previous' | 'year'

/** What a bar of a chart over time stands for. */
export type Every = 'day' | 'week' | 'month'

export interface Context {
  payload: Payload
  /** The request of whoever is looking. */
  req: PayloadRequest
  /**
   * Options for a read made as the signed-in user, with their request and its locale, so that access and localized
   * fields come out as they do anywhere else; with the server's access where the widget asks for that (`overrideAccess`).
   */
  as: { depth: 0; overrideAccess: boolean; user: Viewer; req?: PayloadRequest; locale?: PayloadRequest['locale'] }
  /** Every source the widgets were given, by name, and whether one is for the person looking. */
  sources: Record<string, AnySource>
  /** Asked of what the collection lets them read, and of the source's own `access` where it has one. */
  mayRead: (source: AnySource) => Promise<boolean>
  /** Today in the time zone the widgets were given, as YYYY-MM-DD. */
  today: string
  /** The start of today, of this month and of this year there, as instants. */
  dayStart: string
  monthStart: string
  yearStart: string
  /** The day an instant falls on there, and the instant a day starts at. */
  date: (value: Date | string) => string
  instant: (date: string) => string
  /** The currency amounts are in where a record does not say, and the only one a chart draws. */
  currency: string
  /** What the widget was set up with. */
  data: Record<string, unknown>
  /** The period the dashboard is looked at for, where one is chosen above it: for what names no period of its own. */
  range?: { period: Period; from?: string; to?: string }
  /** The list view of a collection, filtered. */
  list: (slug: CollectionSlug, where?: Where) => string
  edit: (slug: CollectionSlug, id: number | string) => string
  // in the language of the request
  t: (text: Label, vars?: Vars) => string
  plural: (count: number, one: string, many: string) => string
  number: (value: number) => string
  hours: (minutes: number) => string
  money: (amount: number, currency: string) => string
  /** A number written the way a `Format` says. Where a context has none, hours and plain numbers are all it writes. */
  format?: (value: number, format: Format) => string
  /** Amounts per currency as one text. */
  total: (totals: Map<string, number>) => string
  day: (date: string) => string
  /** The month a day is in, with its year: "Oct 26". */
  month: (date: string) => string
  /** The day a week starts on: 0 for Sunday to 6 for Saturday. */
  weekStartsOn: number
  /** The time zone the widgets were given: UTC where it is left out. */
  zone?: string
  /** `'records'` where nothing is to be added up by the database (see `sums` in the options). */
  sums?: 'database' | 'records'
  /** For how many seconds what was read is kept (see `cache` in the options). */
  cache?: number
  /** Where it is kept, where the project handed in a store of its own. */
  store?: CacheStore
  /** How much a widget may ask of the database (see `limits` in the options): each has its default where it is left out. */
  limits?: { records?: number; groups?: number; timeoutMs?: number }
}

/**
 * The records a widget is about. The admin's list view reads filters as alternatives of conditions that all hold,
 * so that is how they are kept: the same object then serves the query and the link to the list.
 */
export class Selection {
  constructor(readonly alternatives: Where[][] = [[]]) {}

  /** The same records, narrowed by more conditions. */
  and(...more: Where[]): Selection {
    return new Selection(this.alternatives.map(conditions => [...conditions, ...more]))
  }

  /** Narrowed by something that has alternatives of its own. */
  within(other: Selection): Selection {
    return new Selection(this.alternatives.flatMap(mine => other.alternatives.map(theirs => [...mine, ...theirs])))
  }

  get where(): Where {
    return this.alternatives.every(conditions => !conditions.length) ? {} : { or: this.alternatives.map(conditions => ({ and: conditions })) }
  }

  /** For a link: nothing where there is nothing to filter by. */
  get filter(): Where | undefined {
    return this.alternatives.every(conditions => !conditions.length) ? undefined : this.where
  }
}

/** Records that meet any one of several sets of conditions, each set all holding: `anyOf([mine], [shared, open])`. */
export const anyOf = (...alternatives: Where[][]) => new Selection(alternatives)

/** A field's or a collection's name as words: `estimatedTime` and `time-tracking` as "Estimated time" and "Time tracking". */
export const worded = (name: string) => {
  const words = name.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[-_.]+/g, ' ').trim().toLowerCase()
  return words.charAt(0).toUpperCase() + words.slice(1)
}

/** A label as Payload's config has them, as one of ours: one that is worked out by a function is replaced by the name in words. */
export const labelled = (label: unknown, name: string): Label =>
  typeof label === 'string' && label ? label
    : label && typeof label === 'object' && Object.values(label).every(value => typeof value === 'string') ? label as Record<string, string>
      : worded(name)

/** What a source is called: what it was given, or what its collection is. */
export const nameOf = (payload: Payload, from: AnySource): Label =>
  from.label ?? labelled(payload.collections[from.slug as CollectionSlug]?.config.labels?.plural, from.slug)

const leaf = (where: Where) => !('or' in where) && !('and' in where)

/**
 * A filter as Payload takes them anywhere, `and` and `or` included, as a selection. What the admin's filter builder
 * writes, alternatives of conditions, stays in that shape, so the list behind a widget can show it; anything nested
 * deeper is kept whole as one condition.
 */
export const selected = (where: Where | undefined | null): Selection => {
  if (!where || typeof where !== 'object' || !Object.keys(where).length) return new Selection()
  const split = (one: Where): Where[] => (leaf(one) ? Object.entries(one).map(([field, condition]) => ({ [field]: condition }) as Where) : [one])
  const keys = Object.keys(where)
  if (keys.length === 1 && Array.isArray(where.or)) {
    return new Selection(where.or.map(alternative =>
      Object.keys(alternative).length === 1 && Array.isArray(alternative.and) && alternative.and.every(leaf) ? alternative.and.flatMap(split) : split(alternative)))
  }
  if (keys.length === 1 && Array.isArray(where.and) && where.and.every(leaf)) return new Selection([where.and.flatMap(split)])
  return new Selection([split(where)])
}

/** What only holds other fields: a group, or the rows of an array. Not what points elsewhere, which is an id as well, and not blocks. */
type Holding<T> = [T] extends [readonly (infer Row)[]] ? ([Row] extends [object] ? (Row extends { blockType: unknown } ? never : Row) : never) : [T] extends [object] ? T : never

/** The fields of a record that hold a `Leaf`, by their paths: `total`, `totals.net` in a group, `items.price` in the rows of an array. */
export type Paths<T, Leaf, Depth extends unknown[] = []> = {
  [P in keyof T & string]:
    | (NonNullable<T[P]> extends Leaf ? P : never)
    | (Depth['length'] extends 2 ? never : Holding<NonNullable<T[P]>> extends infer Inner ? ([Inner] extends [never] ? never : `${P}.${Paths<Inner, Leaf, [...Depth, 0]>}`) : never)
}[keyof T & string]

/** The fields of a collection that hold a number, the ones inside groups and rows included. */
export type Numbers<S extends CollectionSlug> = Paths<Doc<S>, number>

/** Every field of a collection by its path. */
export type Fields<S extends CollectionSlug> = Paths<Doc<S>, unknown>

/**
 * A measure said in place, without declaring it: one of a collection's numbers, or of a source's measures that add
 * one up, made one figure in one of four ways.
 *
 *   measure: { avg: 'total' }
 *   measure: { max: 'estimatedTime', format: 'hours' }
 *   measure: { sum: { multiply: ['quantity', 'price'] }, format: 'money' }
 *
 * In place of a field it takes a formula over several (see `Formula`), which the database can work out as well.
 * How it is written is the field's own (see `FieldHint`) or the measure's where nothing is said here.
 */
export type Reckoned<N extends string = string, T extends string = string> = { [C in Calc]: { [K in C]: N | Exclude<Formula<N, T>, string> } & { [K in Exclude<Calc, C>]?: never } }[Calc] & {
  format?: Format
  /** Where it is money: the field that holds the currency of a record. */
  currency?: string
}

export interface Reading {
  value: string; note?: string; tone?: Tone; href?: string
  /** The figure as a number: what is compared with the period before and set against a goal. A measure of the project's own gives it to take part in those. */
  amount?: number
}

/** One point of what a figure was over time. */
export interface Point { label: string; amount: number; shown: string }

/** What a figure is asked for besides its number: all of it is read, none of it says how the tile looks. */
export interface More {
  /** The same measure over the period before: needs a period that has a beginning. */
  previous?: { value: string; amount: number }
  /** Whether it is more or less than then. */
  trend?: 'up' | 'down' | 'flat'
  /** What it is set against, and how much of that it is: 1 is all of it. */
  goal?: { value: string; amount: number; share: number }
  /** What it was over time. */
  series?: Point[]
}
export interface Row {
  title: string; detail: string; href: string; late?: boolean
  /** What it has in each of the list's `columns`, where it is drawn as a table. */
  cells?: string[]
}
export interface ListReading {
  note: string; tone: Tone; rows: Row[]; empty: string; href?: string
  /** What the columns are called, where the list was asked for as a table of fields. */
  columns?: string[]
  /** The form for a new one, where the person looking may add one. */
  add?: { href: string; label: string }
  /** A box that adds one by a single field, its title unless said otherwise. */
  quick?: { slug: string; field?: string; data?: Record<string, unknown>; placeholder: string }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Loose = any

type IsAny<T> = 0 extends 1 & T ? true : false

// a type-only mark: nothing of it is there when the config runs
declare const RAW: unique symbol

/** A filter the types do not follow, taken as it is: made with `raw`. */
export interface RawWhere { readonly [RAW]: true }

/**
 * A filter as Payload takes it, passed over by the types: for what they cannot say, a path into what a field points
 * at (`{ 'customer.country': { equals: 'Croatia' } }`), a filter made elsewhere as a `Where`. It is still checked as
 * the config is built, against the collection's fields where it names one of them.
 *
 *   where: raw({ 'customer.country': { equals: 'Croatia' } })
 */
export const raw = (where: Where): RawWhere => where as unknown as RawWhere

/** What a field is compared with: what is pointed at by its id, a field that holds several by any one of them. */
type One<V> = V extends { id: infer Id } ? Id : V extends object ? unknown : V
type Same<V> = NonNullable<V> extends readonly (infer Each)[] ? One<Each> : One<NonNullable<V>>
/** What is more or less than a field: a number than a number, a date than a date or a moment by name (see `Moment`). */
type Ordered<V> = [V] extends [number] ? number : [V] extends [string] ? Moment | (string & {}) : unknown

/** How a field of the type `V` can be compared, as Payload compares in a filter: a choice of a select only with one of its own. */
export type FieldWhere<V> = IsAny<V> extends true ? WhereField : {
  equals?: Same<V> | null
  not_equals?: Same<V> | null
  in?: Same<V>[]
  not_in?: Same<V>[]
  all?: Same<V>[]
  exists?: boolean
  greater_than?: Ordered<Same<V>>
  greater_than_equal?: Ordered<Same<V>>
  less_than?: Ordered<Same<V>>
  less_than_equal?: Ordered<Same<V>>
  like?: string
  not_like?: string
  contains?: Same<V> | string
  near?: unknown
  within?: unknown
  intersects?: unknown
}

/** Every field of a record with what it holds, by its path: as `Paths`, through groups and the rows of arrays, twice at most. */
type Entries<D, Prefix extends string = '', Depth extends unknown[] = []> = {
  [P in keyof D & string]-?:
    | [`${Prefix}${P}`, D[P]]
    | (Depth['length'] extends 2 ? never : Holding<NonNullable<D[P]>> extends infer Inner ? ([Inner] extends [never] ? never : Entries<Inner, `${Prefix}${P}.`, [...Depth, 0]>) : never)
}[keyof D & string]

/** A filter of records of the type `D`: each field by its path, compared as it can be, with `and` and `or` of the same. */
export type WhereOf<D> =
  | ({ [E in Entries<D> as E[0]]?: FieldWhere<E[1]> } & { and?: WhereOf<D>[]; or?: WhereOf<D>[] })
  | RawWhere

/**
 * A filter as Payload takes them anywhere, of the fields the collection has: a field that is not there, a way to
 * compare it there is none of, or a choice its select does not offer does not compile. A date can be compared with a
 * moment by name (`{ dueDate: { less_than: 'today' } }`). What the types cannot say goes through `raw`. Without the
 * types Payload generates, any filter.
 */
export type Narrowing<S extends CollectionSlug = Loose> =
  IsAny<S> extends true ? Where | RawWhere
    : string extends keyof Doc<S> ? Where | RawWhere
      : WhereOf<Doc<S>>

/** One of the conditions that all hold in a filter worked out by a function: a filter in itself. */
export type Condition<S extends CollectionSlug = Loose> = Narrowing<S>

/** What records are sorted by: a field, with `-` before it for the other way round. */
export type Sort<S extends CollectionSlug = Loose> = (keyof Doc<S> & string) | `-${keyof Doc<S> & string}` | (string & {})

export interface Filter<S extends CollectionSlug = Loose> {
  label: Label
  /**
   * Which records, as Payload filters them anywhere, moments by name included: `{ dueDate: { less_than: 'today' } }`.
   * Or worked out for whoever is looking: a function that gives the same, conditions that all hold, or a selection
   * where there are alternatives (`anyOf([…], […])`).
   */
  where: Narrowing<S> | ((context: Context) => Selection | Condition<S>[] | Narrowing<S>)
  /**
   * What is worth saying under the number of them, where that is how many of them are in another of the source's
   * filters: `{ count: 'fresh', some: '{count} not contacted yet', none: 'All contacted', tone: 'warn' }`.
   */
  note?: Aside
  /** What is worth saying under the number of them, worked out: it is handed how many were `found`. In place of `note`. */
  remark?: (asked: Asked & { found: number }) => Promise<Pick<Reading, 'note' | 'tone'>> | Pick<Reading, 'note' | 'tone'>
}

/** What a measure, a list or a remark is handed: who asks and how things are said to them, which records, and the source they are of. */
export interface Asked<S extends CollectionSlug = Loose> {
  context: Context
  selection: Selection
  source: From<S>
}

/** What a count says under it: how many of what it counts are in another of the source's filters. */
export interface Aside<F extends string = string> {
  /** One of the source's filters. */
  count: F
  /** Counted in the whole source, where it is not only within what the widget shows. */
  whole?: boolean
  /** Said where there are some: `'{count} not contacted yet'`. */
  some: string
  /** Said where there are none. Nothing where it is left out. */
  none?: string
  /** Said where the widget itself found nothing. What `none` says where it is left out. */
  empty?: string
  /** How the tile is doing where there are some: `'warn'` or `'bad'`. Calm where it is left out. */
  tone?: Tone
}

/** The number in a record that a sum adds up and a chart draws. */
export interface Amount<D> {
  /** The fields it reads, by their paths. */
  select: ((keyof D & string) | (string & {}))[]
  of: (doc: D) => number
  format: Format
  /** Where it is money: the currency of a record. One that has none counts in the currency the widgets were given. */
  currency?: (doc: D) => string | null | undefined
  /** How the records' numbers are made one; added up where it is left out. */
  how?: Calc
  /** What the records it is made of are called, for one and for more of them; "record" where it is left out. */
  unit?: [string, string]
  /** Declared without saying how it is written: the field says, where the plugin finds it in the collection. */
  loose?: true
  /**
   * Where it is no more than what is in a field, what a formula makes of several, or one for every record where
   * neither is named; and the field that holds its currency. With it the database can do the adding (see ./tally).
   * With both, the formula is what a record counts as and the field is the one it stands for.
   */
  plain?: { field?: string; formula?: Formula; currency?: string }
}

/** A measure as a source can declare it in place: `{ avg: 'total', format: 'money', currency: 'currency' }`. */
export type MeasureSpec<S extends CollectionSlug = Loose, F extends string = string> = Reckoned<Numbers<S>, Fields<S>> & {
  /** Named after the field and how it is worked out where it is left out. */
  label?: Label
  filter?: F
}

/** What a measure or a list is handed to read from: the source it is declared in. */
export type From<S extends CollectionSlug> = Source<S, Loose, Loose, Loose, Loose, Loose>

export interface Measure<S extends CollectionSlug = Loose, F extends string = string> {
  label: Label
  /** Kept to one filter where it only makes sense there; the widget's own filter is then left aside. */
  filter?: F
  read: (asked: Asked<S>) => Promise<Reading>
  /** A plain count, which lets the filter say what is worth saying about what it found. */
  counts?: true
  /** With it the measure can also be drawn over time or by group. */
  amount?: Amount<Doc<S>>
}

export interface List<S extends CollectionSlug = Loose, F extends string = string> {
  label: Label
  filter?: F
  /** `limit` is how many rows the widget shows. */
  read: (asked: Asked<S> & { limit: number }) => Promise<ListReading>
}

/**
 * A collection as the widgets see it. The names of its filters, measures, lists, groups and scopes are part of its
 * type, so a widget that picks one that is not there does not compile.
 */
export interface Source<
  S extends CollectionSlug = CollectionSlug,
  F extends string = string, M extends string = string, L extends string = string, G extends string = string, K extends string = string,
> {
  slug: S
  /** The collection's own where it is left out. */
  label?: Label
  /**
   * Who it is for, on top of what the collection lets them read: asked as Payload asks a collection, so the same
   * functions serve. A filter in place of `true` leaves its widgets only those records.
   */
  access?: Access
  /**
   * The names it was kept under before: a widget somebody set up when it was called one of them goes on showing
   * what it showed. Without it, a declared source that is renamed leaves those widgets saying they are not set up.
   */
  aliases?: string[]
  /** Left as it is declared: nothing the plugin finds in the collection by itself is added to it. */
  discover?: boolean
  /** The collection keeps drafts: the admin lists the latest version of each, and so do the widgets. */
  draft?: boolean
  /** The date a period and a chart over time go by; `createdAt` where it is left out. */
  date?: (keyof Doc<S> & string) | (string & {})
  /** The other dates a widget can go by instead, each with what to call it. */
  dates?: Record<string, Label>
  /** The fields a list can show as the columns of a table, each with what to call it: found in the collection. */
  columns?: Record<string, Label>
  filters: Record<F, Filter<S>>
  measures: Record<M, Measure<S, F>>
  lists?: Record<L, List<S, F>>
  /**
   * The fields it can be split by, each with what to call it. A select field gives the labels of its options,
   * a relationship the titles of what it points at.
   */
  groups?: Record<G, Label>
  /** How to narrow it to one of something, by what that is called: a widget on the page of a project is given `{ project: id }`. */
  scopes?: Record<K, (id: number | string) => Where>
}

/** A source whatever it is of: what is kept, and what the widgets somebody sets up themselves read by name. */
export type AnySource = Source<Loose, Loose, Loose, Loose, Loose, Loose>

/**
 * Declares a source. The collection's generated type checks the field names and types the records its measures and
 * lists are handed; the names of what is declared are checked wherever a widget picks from it.
 *
 *   export const tasks = source('tasks', {
 *     label: 'Tasks', access: ({ req }) => req.user?.role === 'admin', date: 'dueDate',
 *     filters: { open: { where: { status: { not_equals: 'done' } } }, late: { label: 'Overdue', where: { dueDate: { less_than: 'today' } } } },
 *     measures: { estimated: { sum: 'estimatedTime', format: 'hours' } },
 *     groups: { status: 'Status' },
 *   })
 */
export const source = <
  const S extends CollectionSlug,
  F extends string = never, M extends string = never, L extends string = never,
  // the whole of `groups` rather than its names, so that the editor offers the collection's fields for them
  const G extends Partial<Record<Fields<S>, string>> = Record<never, string>, K extends string = never,
>(slug: S, definition: {
  /** The collection's own where it is left out. */
  label?: Label
  /** Who it is for, on top of what the collection lets them read; a filter leaves its widgets only those records. */
  access?: Access
  /**
   * `false` to have only what is declared here. Otherwise what the plugin finds in the collection by itself is
   * there too: a sum for each number field, a group for each select and relationship, a list of the latest.
   */
  discover?: boolean
  /**
   * The names it was kept under before: a widget somebody set up when it was called one of them goes on showing
   * what it showed. Without it, a declared source that is renamed leaves those widgets saying they are not set up.
   */
  aliases?: string[]
  draft?: boolean
  date?: Paths<Doc<S>, string>
  /** The other dates a widget can go by instead, each with what to call it: `{ dueDate: 'Due' }`. */
  dates?: Partial<Record<Paths<Doc<S>, string>, Label>>
  /** Each with what it is called; named after its key where that is left out. */
  filters?: Record<F, Omit<Filter<S>, 'label' | 'note'> & { label?: Label; note?: Aside<NoInfer<F>> }>
  /**
   * How many there are is always there, as `count`: declare it only to call it something else. One that only makes
   * one figure of a number field can be said in place: `{ average: { avg: 'total', format: 'money' } }`, and so can
   * one worked out of several: `{ value: { sum: { multiply: ['quantity', 'price'] }, format: 'money' } }`.
   */
  measures?: Record<M, Measure<S, NoInfer<F>> | MeasureSpec<S, NoInfer<F>>>
  lists?: Record<L, List<S, NoInfer<F>>>
  /** The fields it can be split by, each with what to call it: `{ status: 'Status', 'address.country': 'Country' }`. */
  groups?: Partial<Record<Fields<S>, string>> & G & Record<Exclude<keyof G, Fields<S>>, never>
  scopes?: Record<K, (id: number | string) => Where>
}): Source<S, F, M | 'count', L, keyof G & string, K> => {
  const filters = Object.fromEntries(Object.entries(definition.filters ?? {}).map(([name, filter]) => [name, { label: worded(name), ...(filter as object) }]))
  const measures = Object.fromEntries(Object.entries(definition.measures ?? {}).map(([name, measure]) => [name, 'read' in (measure as object) ? measure : declared(name, measure as MeasureSpec)]))
  return { ...definition, slug, filters, measures: 'count' in measures ? measures : { count: count(), ...measures } } as Loose
}

/** A record with only the fields that were asked for, and its id. */
export type Selected<S extends CollectionSlug, K extends keyof Doc<S>> = Pick<Doc<S>, K | ('id' & keyof Doc<S>)>

/** Every record of a selection, with only the fields asked for: typed as the collection's records, kept to those fields. */
export const records: {
  /** Of what a measure or a list was handed: `records(asked, ['total'])`, or of other records of the source with `{ ...asked, selection }`. */
  <S extends CollectionSlug, const K extends keyof Doc<S> & string>(asked: Asked<S>, select: K[], more?: { limit?: number; sort?: Sort<S> }): Promise<Selected<S, K>[]>
  <S extends CollectionSlug, const K extends keyof Doc<S> & string>(context: Context, from: From<S>, selection: Selection, select: K[], more?: { limit?: number; sort?: Sort<S> }): Promise<Selected<S, K>[]>
} = (first: Context | Asked, ...rest: Loose[]) => ('selection' in first
  ? fetched(first.context, first.source, first.selection, rest[0], rest[1] ?? {})
  : fetched(first, rest[0], rest[1], rest[2], rest[3] ?? {})) as Loose

export const shown = (context: Context, format: Format, totals: Map<string, number>) => {
  if (format === 'money') return totals.size ? context.total(totals) : context.money(0, context.currency)
  const amount = [...totals.values()].reduce((sum, value) => sum + value, 0)
  return context.format ? context.format(amount, format) : format === 'hours' ? context.hours(amount) : context.number(amount)
}

/** The records' amounts made one as the measure has it, per currency where they are money. */
export const added = <D>(context: Context, docs: D[], amount: Amount<D>) => {
  const each = new Map<string, number[]>()
  for (const doc of docs) {
    const currency = amount.format === 'money' ? currencyOf(context, amount, doc) : ''
    each.set(currency, [...(each.get(currency) ?? []), amount.of(doc)])
  }
  return new Map([...each].map(([currency, values]) => [currency, combined(amount.how, values)]))
}

/** A measure that makes one figure of a number in each record: as a figure, and as what a chart draws. */
export const reckoned = <S extends CollectionSlug = Loose>(label: Label, amount: Amount<Doc<S>>, more: { filter?: string } = {}): Measure<S, never> => ({
  label,
  amount,
  ...(more.filter ? { filter: more.filter as never } : {}),
  read: async ({ context, selection, source: from }) => {
    const { over, cut } = await tallied(context, from, selection, amount)
    const cells = over()
    const totals = new Map(cells.map(cell => [cell.currency, made(amount.how, [cell])]))
    const found = countOf(cells)
    return {
      value: shown(context, amount.format, totals),
      // of money, what is in the currency the widgets were given
      amount: totals.get(amount.format === 'money' ? context.currency.toUpperCase() : '') ?? 0,
      // more than can be read at once: said, so the figure is not taken for all of them
      note: cut ? context.t('Only the first {count} are counted', { count: context.number(recordsOf(context)) })
        : found ? context.plural(found, amount.unit?.[0] ?? 'record', amount.unit?.[1] ?? 'records') : context.t('Nothing recorded yet'),
      ...(cut ? { tone: 'warn' as const } : {}),
    }
  },
})

/** What a measure said in place is called where it is given no name: the field, and how it is worked out. */
export const CALLED: Record<Calc, string> = { sum: '{what}', avg: 'Average {what}', min: 'Lowest {what}', max: 'Highest {what}' }

/**
 * The number a record has in a field, or what a formula makes of several, and its currency where another field
 * holds that. A number in the rows of an array is all the rows of a record added up.
 */
export const amountOf = (of: Formula, format: Format, how: Calc = 'sum', currency?: string): Amount<Loose> => ({
  select: [...pathsIn(of), ...(currency ? [currency] : [])],
  of: doc => numberOf(of, doc),
  format,
  how,
  plain: { ...(typeof of === 'string' ? { field: of } : { formula: of }), ...(currency ? { currency } : {}) },
  ...(currency ? { currency: doc => (at(doc, currency) ? String(at(doc, currency)) : undefined) } : {}),
})

/** How a measure said in place is worked out, and of what: a field or a measure by its name, or a formula. */
export const calcOf = (spec: unknown): [Calc, Formula] | undefined => {
  const how = spec && typeof spec === 'object' ? CALCS.find(calc => typeof (spec as Record<string, unknown>)[calc] === 'string' || isFormula((spec as Record<string, unknown>)[calc])) : undefined
  return how ? [how, (spec as Record<Calc, Formula>)[how]] : undefined
}

const declared = (name: string, spec: MeasureSpec): Measure => {
  const [how, of] = calcOf(spec) ?? ['sum', name]
  // what is worked out of several fields is written as a number unless it says otherwise
  return reckoned(spec.label ?? worded(name), { ...amountOf(of, spec.format ?? 'number', how, spec.currency), ...(spec.format || typeof of !== 'string' ? {} : { loose: true as const }) }, { filter: spec.filter })
}

/** How many there are. What is worth adding comes from the filter, see `Filter.remark`. */
export const count = (label: Label = 'How many'): Measure<Loose, never> => ({
  label,
  counts: true,
  amount: { select: [], of: () => 1, format: 'number', plain: {} },
  read: async ({ context, selection, source: from }) => {
    const found = await counted(context, from, selection)
    return { value: String(found), amount: found }
  },
})

/** A number field added up: as a figure, and as what a chart draws. */
export const sum = <S extends CollectionSlug>(label: Label, field: Numbers<S>, format: Format, more: {
  currency?: keyof Doc<S> & string
  note?: [string, string]
  /**
   * Where a record does not simply count as its field, what it counts as. A formula (see `Formula`) the database
   * can work out as well; a function it cannot, so the records are read, with what else it reads named in `select`.
   */
  of?: ((doc: Doc<S>) => number) | Exclude<Formula<Numbers<S>, Fields<S>>, string>
  select?: (keyof Doc<S> & string)[]
} = {}): Measure<S, never> => {
  type D = Doc<S>
  const { of } = more
  const plain = amountOf(typeof of === 'function' || of === undefined ? field : of as Formula, format, 'sum', more.currency) as Amount<D>
  const amount: Amount<D> = {
    ...plain,
    ...(more.note ? { unit: more.note } : {}),
    // what a function makes of a record only reading it tells
    ...(typeof of === 'function' ? { of, select: [...new Set([field, ...plain.select, ...(more.select ?? [])])], plain: undefined } : {}),
    ...(typeof of === 'object' ? { select: [...new Set([field, ...plain.select])], plain: { ...plain.plain, field } } : {}),
  }
  if (!amount.plain) delete amount.plain
  delete amount.how
  return reckoned<S>(label, amount)
}

/** The first few records of a selection as rows. */
export const rows = <S extends CollectionSlug, const K extends keyof Doc<S> & string, const F extends string = never>(label: Label, spec: {
  /** The fields a row is made of: `doc` in `row` has these and no others. */
  select: K[]
  sort: Sort<S>
  row: (doc: Selected<S, K>, context: Context) => Omit<Row, 'href'>
  /** What it says where there are none. */
  empty: string
  /** Kept to one of the source's filters, whatever the widget's own. */
  filter?: F
  more?: (context: Context) => Pick<ListReading, 'add' | 'quick'>
}): List<S, F> => ({
  label,
  ...(spec.filter ? { filter: spec.filter } : {}),
  read: async ({ context, selection, source: from, limit }) => {
    const [docs, found] = await Promise.all([
      fetched<Selected<S, K> & { id: number | string }>(context, from, selection, spec.select, { limit, sort: spec.sort }),
      counted(context, from, selection),
    ])
    const made = docs.map(doc => ({ ...spec.row(doc, context), href: context.edit(from.slug, doc.id) }))
    const late = made.filter(row => row.late).length
    return {
      note: found ? context.t('{count} in all', { count: found }) : '',
      tone: late ? 'bad' : 'calm',
      rows: made,
      empty: context.t(spec.empty),
      ...spec.more?.(context),
    }
  },
})

// what `readFigure`, `readList` and `readChart` take besides the request and the source
export type { ReadChartOptions, ReadFigureOptions, ReadListOptions } from './data'
/** What `readFigure` gives: the figure, with what it was asked for besides. */
export type FigureReading = Awaited<ReturnType<typeof readFigure>>
