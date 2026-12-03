import type { Access, CollectionSlug, FlattenedField, Where } from 'payload'
import { dateProblems, figureProblems, measureAt, measureProblems, seriesProblems, Misconfigured, nameProblems, noSource, timedOut, Unavailable, isDate, whereProblems, type Problem } from './check'
import { accessTo, readable, sourceCalled } from './options'
import { after, weekOf } from './time'
import { momentAt, months, timed as atMoments } from './when'
import { at, fieldsIn, found as located } from './formula'
import { once } from './memo'
import { counted, countOf, currencyOf, fetched, made, ranking, recordsOf, REST, tallied, TimedOut, type Cell, type Dim, type Keep } from './tally'
import { amountOf, sameFormat, toneAt, type Tones, type Aside, CALLED, calcOf, labelled, nameOf, reckoned, selected, Selection, shown, type Amount, type AnySource, type Context, type Format, type Label, type ListReading, type Compare, type Every, type Measure, type More, type Period, type Reading, type Reckoned, type Tone } from './types'

// What a widget shows, read out of a source: a figure, a short list, or bars over time or by group.
// The same three serve the dashboard and any other page, which may pass a scope: one project, one client.

export interface Pick {
  /** The source itself, or the name it was given to the plugin by: what a widget somebody set up themselves keeps. */
  source: AnySource | string
  /** One of the source's filters; none is all of its records. */
  filter?: string
  /** Which of its records, as Payload filters them anywhere, `and` and `or` included. On top of `filter`, where both are given. */
  where?: Where
  period?: Period
  /** The date the period goes by: the source's own where it is left out. */
  date?: string
  /** For the period between two dates: the first and the last day, as YYYY-MM-DD. Either may be left out. */
  from?: string
  to?: string
  /** Only what belongs to one of something, as the source's `scopes` call it: `{ project: 12 }`. */
  scope?: Record<string, number | string>
  /** Who it is for, on top of who its source is for: asked as Payload asks a collection, a filter leaving only some of the records. */
  access?: Access
}
/** Read with the server's access in place of the person's own: only what gives no records away, a figure and a chart. */
interface Elevated { overrideAccess?: boolean }
/** One of the source's measures by name, or one said in place: `{ avg: 'total' }`. */
type Measured = string | Reckoned
export interface FigurePick extends Pick, Elevated {
  measure?: Measured
  /** Also read for the period before this one, which is as long and ends where this one starts. */
  compare?: Compare
  /** What the figure is set against, in what the measure counts. */
  goal?: number
  /** When it needs attention and when it is urgent, by what it comes to: `{ warn: { above: 10 }, bad: { above: 25 } }`. In place of what its filter would say of that. */
  tone?: Tones
  /**
   * What the line under the figure says, in place of the usual: `'{change} on last month'`, `'{left} to go'`. It can
   * use `{value}`, `{note}` (what it would have said), with `compare` `{previous}` and `{change}`, and with a goal
   * `{goal}`, `{percent}` and `{left}`.
   */
  note?: string
  /** How it is drawn, where that asks for more to be read: a sparkline needs the figure over time. */
  as?: string
}
export interface ListPick extends Pick {
  list?: string; limit?: number
  /** Fields of the collection to show as the columns of a table, in place of the list's own rows: `['title', 'status', 'total']`. */
  columns?: string[]
  /** The field the table is sorted by, with `-` before it for the other way round; the latest first where it is left out. */
  sort?: string
}
export interface ChartPick extends Pick, Elevated {
  /** One measure, or several to set side by side: each is then a series. */
  measure?: Measured | Measured[]
  by?: string
  /** Over time, what a bar stands for: a day up to two months and a month beyond where it is left out. */
  every?: Every
  /** One of the source's groups to tell every bar apart by: each of the first few of its values is then a series. */
  series?: string
  /**
   * The currency a chart of money is drawn in: `'USD'`. Left out, it is the project's, or where no record is in
   * that, the one most of them are in. What is in another is said under the chart, not added.
   */
  currency?: string
}

export interface Bar { label: string; amount: number; shown: string; href?: string }
/**
 * One of several things a chart draws at once: a measure, or one value of what it is told apart by. Its bars are the
 * chart's own, one for one. `peak` is what they are drawn against: the same for the series that count the same thing.
 */
export interface Series { key: string; label: string; total: string; peak: number; bars: Bar[] }
/**
 * `href` is the list behind it: there for whoever the collection lets read. With `series`, `bars` are the first
 * measure's, or all of what is told apart taken together; `stacked` says the series add up to them.
 */
export interface ChartReading { note: string; href?: string; bars: Bar[]; empty: string; series?: Series[]; stacked?: boolean }

export { Misconfigured, TimedOut, Unavailable }

const DAY = /^\d{4}-\d{2}-\d{2}/

/** The days a period runs from and to, as YYYY-MM-DD; without an end it runs until now. */
const span = (context: Context, pick: Pick): { start: string | null; end: string | null } => {
  const { today } = context
  if (pick.period === 'today') return { start: today, end: today }
  if (pick.period === 'past') return { start: null, end: after(today, -1) }
  if (pick.period === 'upcoming') return { start: today, end: null }
  const month = `${today.slice(0, 7)}-01`
  if (pick.period === 'week') return { start: weekOf(today, context.weekStartsOn), end: null }
  if (pick.period === 'month') return { start: month, end: null }
  if (pick.period === 'quarter') return { start: months(month, -((Number(today.slice(5, 7)) - 1) % 3)), end: null }
  if (pick.period === 'year') return { start: `${today.slice(0, 4)}-01-01`, end: null }
  // the whole of the one before this one
  if (pick.period === 'lastMonth') return { start: months(month, -1), end: after(month, -1) }
  if (pick.period === 'lastYear') return { start: `${Number(today.slice(0, 4)) - 1}-01-01`, end: `${Number(today.slice(0, 4)) - 1}-12-31` }
  // so many days, today the last of them
  if (pick.period === 'last7') return { start: after(today, -6), end: null }
  if (pick.period === 'last30') return { start: after(today, -29), end: null }
  if (pick.period === 'last90') return { start: after(today, -89), end: null }
  if (pick.period === 'last12') {
    const [year, month] = today.split('-').map(Number)
    return { start: new Date(Date.UTC(year, month - 12, 1)).toISOString().slice(0, 10), end: null }
  }
  // between two days, each a date or a moment by name; said without a period, they are the period
  if (pick.period === 'custom' || (!pick.period && (pick.from || pick.to))) {
    const day = (value: unknown) => {
      const moment = momentAt(context, value)
      if (moment) return context.date(moment)
      return typeof value === 'string' && DAY.test(value) ? context.date(value.length > 10 ? value : `${value}T12:00:00Z`) : null
    }
    return { start: day(pick.from), end: day(pick.to) }
  }
  return { start: null, end: null }
}

/**
 * What a widget picks, for the period the dashboard is looked at: its own where it names one, the dashboard's where
 * it names none or asks for it. A list is for the dashboard's only where it asks, for its rows are seldom about when.
 */
const ranged = <P extends Pick>(context: Context, pick: P, kind: 'figure' | 'list' | 'chart'): P => {
  const asks = pick.period === 'dashboard'
  if (!asks && (pick.period || pick.from || pick.to || kind === 'list' || !context.range)) return pick
  const { period, from, to, compare, ...rest } = pick as P & { compare?: unknown }
  // with nothing chosen it is any time, and of any time, as of what has no beginning, there is nothing before to compare
  const begun = context.range && (context.range.period !== 'custom' || context.range.from)
  return { ...rest, ...context.range, ...(compare && begun ? { compare } : {}) } as P
}

// one given as it was declared is read as the plugin settled it, with what was found in its collection for what it
// does not say itself (its list, its columns); one the plugin was not given is read as it is
const named = (context: Context, source: AnySource | string): AnySource | undefined => (typeof source === 'string' ? sourceCalled(context.sources, source)
  : Object.values(context.sources ?? {}).find(settled => settled === source || (settled.slug === source.slug && !!source.filters && settled.filters === source.filters)) ?? source)

/**
 * The source a widget reads, for whoever asks: with what their access narrows it by, the context to read it with
 * (the server's access where the widget asks for that) and whether the list behind it is theirs to open.
 */
const from = async (asked: Context, pick: Pick & Elevated, kind: 'figure' | 'list' | 'chart') => {
  if (!asked.as.user) throw new Unavailable('Nobody is signed in')
  const source = named(asked, pick.source)
  if (!source) throw new Misconfigured([noSource(String(pick.source), asked.sources)])
  // rows would lead to records nobody could open
  const elevated = !!pick.overrideAccess && kind !== 'list'
  const narrowed = await accessTo(asked.req, source, { access: pick.access, overrideAccess: elevated })
  if (!narrowed) throw new Unavailable('Not for whoever is asking')
  return {
    source, narrowed,
    context: elevated ? { ...asked, as: { ...asked.as, overrideAccess: true } } : asked,
    linked: !elevated || await readable(asked.req, source),
  }
}

/** The date a widget goes by: the one it picked, as long as it reads like a field, or the source's own. */
const dateOf = (source: AnySource, pick: Pick): string => (typeof pick.date === 'string' && /^[\w.]+$/.test(pick.date) ? pick.date : source.date ?? 'createdAt')

/** Said before anything is read: what a widget picks that its source or its collection does not have. */
const sound = async (context: Context, source: AnySource, pick: Omit<FigurePick, 'measure'> & ListPick & ChartPick, kind: 'figure' | 'list' | 'chart') => {
  const fields = context.payload.collections[source.slug as CollectionSlug]?.config.flattenedFields ?? []
  // what a filter or a date is said to lack names only what whoever asks may read: Payload refuses the rest as it
  // refuses a field that is not there, and a hint should not tell them it is
  const theirs = context.as.overrideAccess ? fields : await readableFields(context.req, source.slug, fields)
  const scopes: Problem[] = Object.entries(pick.scope ?? {})
    .filter(([name, id]) => id !== undefined && id !== null && !source.scopes?.[name])
    // better nothing than everybody's figures on the page of one project
    .map(([name]) => ({ code: 'no-scope' as const, text: '{source} cannot be narrowed to a "{name}"', vars: { source: source.slug, name } }))
  const problems = [
    ...nameProblems(source, pick, kind), ...scopes,
    ...whereProblems(source.slug, theirs, pick.where),
    ...(kind === 'list' ? [] : [pick.measure].flat().flatMap((measure, index) => measureProblems(source, fields, measure, measureAt(pick.measure, index)))),
    ...(kind === 'chart' ? seriesProblems(pick) : []),
    ...(kind === 'figure' ? figureProblems(pick as FigurePick) : []),
    ...dateProblems(source.slug, theirs, typeof pick.date === 'string' ? pick.date : undefined),
  ]
  if (problems.length) throw new Misconfigured(problems)
}

/** The fields of a collection whoever makes a request may read, as Payload asks it of a field: once a request. */
const readableFields = (req: Context['req'], slug: string, fields: FlattenedField[]): Promise<FlattenedField[]> => once(req, ['fields', slug], async () => {
  // Payload 4 hands a field's access the collection it is of as well; 3 hands it only the request
  const collection = req?.payload.collections[slug as CollectionSlug]?.config
  const of = async (all: FlattenedField[]): Promise<FlattenedField[]> => {
    const left: FlattenedField[] = []
    for (const field of all) {
      const read = (field as { access?: { read?: (args: { req: unknown; collection?: unknown }) => unknown } }).access?.read
      if (read) {
        let may = false
        try {
          may = !!await read({ req, collection })
        } catch {
          may = false
        }
        if (!may) continue
      }
      const inner = (field as { flattenedFields?: FlattenedField[] }).flattenedFields
      left.push(inner ? { ...field, flattenedFields: await of(inner) } as FlattenedField : field)
    }
    return left
  }
  return of(fields)
})

const fieldsOf = (context: Context, source: AnySource) => context.payload.collections[source.slug as CollectionSlug]?.config.flattenedFields ?? []

/**
 * The measure a widget picks: one the source declares, or one said in place, which is of a measure that adds a
 * number up, worked out another way, or of a number field of the collection.
 */
const measureOf = (context: Context, source: AnySource, picked: Measured | undefined): Measure | undefined => {
  if (typeof picked !== 'object' || !picked) return source.measures[picked ?? 'count']
  const found = calcOf(picked)
  if (!found) return undefined
  const [how, of] = found
  const called = (label: Label) => (how === 'sum' ? label : context.t(CALLED[how], { what: context.t(label).toLowerCase() }))
  // what is worked out of several fields is named after the first of them
  const name = typeof of === 'string' ? of : fieldsIn(of).numbers[0] ?? ''
  const base = typeof of === 'string' ? source.measures[name] as Measure | undefined : undefined
  if (base?.amount) return reckoned(called(base.label), { ...base.amount, how, format: picked.format ?? base.amount.format }, { filter: base.filter })
  const field = located(fieldsOf(context, source), name)?.field
  if (typeof of !== 'string') return reckoned(called(field ? labelled(field.label, field.name) : nameOf(context.payload, source)), amountOf(of, picked.format ?? 'number', how, picked.currency))
  if (field?.type !== 'number') return undefined
  const hint = (field.custom?.widgets || {}) as { format?: Format; currency?: string }
  return reckoned(called(labelled(field.label, name)), amountOf(name, picked.format ?? hint.format ?? 'number', how, picked.currency ?? hint.currency))
}

/**
 * The records a widget is about: its filter, its period and where it stands. `fixed` is a filter the measure or list
 * insists on, `left` what the access of whoever asks leaves of them.
 */
const chosen = (context: Context, source: AnySource, pick: Pick, fixed?: string, left: Where[] = []) => {
  const name = fixed ?? pick.filter
  const filter = name ? source.filters[name] : undefined
  if (name && !filter) throw new Misconfigured([{ text: '{source} has no filter called "{name}"', vars: { source: source.slug, name } }])
  const fields = fieldsOf(context, source)
  // as Payload takes them, in the shape the list behind the widget can show; a moment it names, "today", is the instant that is now
  const plain = (where: Where) => selected(atMoments(context, where, path => isDate(fields, path)))
  const narrowed = (typeof filter?.where === 'function' ? filter.where(context) : filter?.where) ?? []
  // not by its class: the sources come out of the Payload config, which may be loaded apart from the page that reads them
  let selection = Array.isArray(narrowed) ? new Selection([narrowed as Where[]])
    : Array.isArray((narrowed as Selection).alternatives) ? new Selection((narrowed as Selection).alternatives) : plain(narrowed as Where)
  // what the widget itself is narrowed by
  if (pick.where) selection = selection.within(plain(pick.where))
  for (const where of left) selection = selection.within(selected(where))

  for (const [kind, id] of Object.entries(pick.scope ?? {})) {
    if (id === undefined || id === null) continue
    const scope = source.scopes?.[kind]
    if (scope) selection = selection.and(scope(id))
  }

  const { start, end } = span(context, pick)
  const date = dateOf(source, pick)
  if (start) selection = selection.and({ [date]: { greater_than_equal: context.instant(start) } })
  // the last day counts whole
  if (end) selection = selection.and({ [date]: { less_than: context.instant(after(end, 1)) } })
  return { selection, filter }
}

/** What to call it where nobody gave it a name: the source, and what of it. */
export const titleOf = (context: Context, pick: Omit<FigurePick, 'measure'> & ListPick & ChartPick, kind: 'figure' | 'list' | 'chart') => {
  const source = named(context, pick.source)
  if (!source) return context.t('Widget')
  // several measures are named by the chart itself, each for its own
  const part = kind === 'list' ? source.lists?.[pick.list ?? ''] : Array.isArray(pick.measure) ? undefined : measureOf(context, source, pick.measure)
  const filter = source.filters[part?.filter ?? pick.filter ?? '']
  const what = part && !('counts' in part && part.counts) ? context.t(part.label) : ''
  const split = kind === 'chart' && pick.by && pick.by !== 'time' ? (source.groups as Record<string, Label> | undefined)?.[pick.by] : undefined
  return [
    context.t(nameOf(context.payload, source)), filter ? context.t(filter.label).toLowerCase() : '', what.toLowerCase(),
    split ? context.t('by {what}', { what: context.t(split).toLowerCase() }) : '',
  ].filter(Boolean).join(' · ')
}

/**
 * The period before one: as long, and ending where it starts; a month or a year to date is set against the same days
 * of the one before. Those are not always as many: on 31 March this month is set against the whole of February,
 * which ends on its 28th. That is meant: a span as long would start in January, or run into this month, and
 * "on last month" would then not be last month.
 */
const before = (context: Context, pick: Pick & { compare?: Compare }): { from: string; to: string } | undefined => {
  const { start, end } = span(context, pick)
  if (!start) return undefined
  const last = end ?? context.today
  // the same days a year before, whatever the period
  if (pick.compare === 'year') return { from: months(start, -12), to: months(last, -12) }
  // a whole month or year is set against the whole of the one before, however long that was
  if (pick.period === 'lastMonth') return { from: months(start, -1), to: after(start, -1) }
  if (pick.period === 'lastYear') return { from: months(start, -12), to: after(start, -1) }
  if (pick.period === 'week') return { from: after(start, -7), to: after(last, -7) }
  const back = pick.period === 'month' ? 1 : pick.period === 'quarter' ? 3 : pick.period === 'year' || pick.period === 'last12' ? 12 : 0
  if (back) return { from: months(start, -back), to: months(last, -back) }
  const days = Math.round((Date.parse(last) - Date.parse(start)) / 86400000) + 1
  return { from: after(start, -days), to: after(start, -1) }
}

/** By how much one number is more or less than another, as a share of it: "+12%". Nothing where there was nothing. */
const changed = (context: Context, now: number, then: number) => {
  if (!then) return now ? '' : '0%'
  const share = Math.round(((now - then) / Math.abs(then)) * 100)
  return `${share > 0 ? '+' : share < 0 ? '−' : ''}${context.number(Math.abs(share))}%`
}

/**
 * What is read for a widget, or a notice that it took longer than `limits.timeoutMs`: the database is told to give
 * up where it adds up (see ./tally), and whatever else is still being read is let be and its answer passed over.
 */
const bounded = async <T>(asked: Context, what: string, read: () => Promise<T>): Promise<T> => {
  const ms = asked.limits?.timeoutMs
  if (!ms) return read()
  let timer: ReturnType<typeof setTimeout> | undefined
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new TimedOut(ms)), ms)
  })
  try {
    return await Promise.race([read(), late])
  } catch (error) {
    // by name as well: what threw it may be another copy of the plugin
    if (error instanceof TimedOut || timedOut(error)) asked.payload.logger.warn(`widgets: ${what} took longer to read than the ${ms} ms it is given`)
    throw error
  } finally {
    clearTimeout(timer)
  }
}

const sourceName = (pick: Pick) => (typeof pick.source === 'string' ? pick.source : pick.source.slug)

export const readFigure = (asked: Context, pick: FigurePick): Promise<Reading & More & { tone: Tone }> =>
  bounded(asked, `a figure of ${sourceName(pick)}`, () => figureOf(asked, pick))

const figureOf = async (asked: Context, given: FigurePick): Promise<Reading & More & { tone: Tone }> => {
  const pick = ranged(asked, given, 'figure')
  const { source, narrowed, context, linked } = await from(asked, pick, 'figure')
  await sound(context, source, pick, 'figure')
  const measure = measureOf(context, source, pick.measure)
  if (!measure) throw new Misconfigured([{ code: 'no-measure', text: '{source} has no measure called "{name}"', vars: { source: source.slug, name: String(pick.measure ?? 'count') } }])
  const { selection, filter } = chosen(context, source, pick, measure.filter, narrowed)

  // what else it shows is read alongside: the period before, and the figure over time
  const goal = Number(pick.goal) > 0 ? Number(pick.goal) : undefined
  const drawn = pick.as === 'sparkline'
  const earlier = pick.compare ? before(context, pick) : undefined
  const [reading, previous, line] = await Promise.all([
    measure.read({ context, selection, source }),
    earlier ? measure.read({ context, selection: chosen(context, source, { ...pick, period: 'custom', ...earlier }, measure.filter, narrowed).selection, source }) : undefined,
    drawn ? chartOf(asked, { ...pick, by: 'time' }) : undefined,
  ])
  // a plain count says what its filter finds worth saying
  const found = Number(reading.value)
  const aside = async ({ count, whole, some, none, empty, tone }: Aside): Promise<{ note?: string; tone?: Tone }> => {
    const theirs = chosen(context, source, { source: pick.source, filter: count, scope: pick.scope }, undefined, narrowed).selection
    const of = await counted(context, source, whole ? theirs : selection.within(theirs))
    const text = of ? some : found ? none : empty ?? none
    return { ...(text ? { note: context.t(text, { count: of }) } : {}), tone: of ? tone ?? 'calm' : 'calm' }
  }
  const remark = !measure.counts ? {} : filter?.remark ? await filter.remark({ context, found, selection, source }) : filter?.note ? await aside(filter.note) : {}
  const plain: Reading & { tone: Tone } = { tone: 'calm', href: context.list(source.slug, selection.filter), ...reading, ...remark }
  // told when it needs attention, it is that and not what its filter makes of it; a count is its own number
  const told = toneAt(pick.tone, reading.amount ?? (measure.counts && Number.isFinite(found) ? found : undefined))
  if (told) plain.tone = told
  // the list behind it is the collection's own: not for whoever only this figure is for
  if (!linked) delete plain.href
  if (!pick.compare && !goal && !drawn && !pick.note) return plain

  const now = reading.amount
  if ((pick.compare || goal) && now === undefined) {
    throw new Misconfigured([{ text: '"{name}" of {source} gives no number to compare or to set against a goal', vars: { source: source.slug, name: String(pick.measure ?? 'count') } }])
  }
  // written as the measure writes its own
  const format = measure.amount?.format ?? 'number'
  const written = (value: number) => shown(context, format, new Map([[format === 'money' ? context.currency.toUpperCase() : '', value]]))
  const more: More = {}
  const vars: Record<string, string> = { value: plain.value, note: plain.note ?? '' }
  const usual: string[] = []

  if (previous && now !== undefined) {
    const then = previous
    const amount = then.amount ?? 0
    more.previous = { value: then.value, amount }
    more.trend = now > amount ? 'up' : now < amount ? 'down' : 'flat'
    vars.previous = then.value
    vars.change = changed(context, now, amount)
    usual.push(pick.compare === 'year'
      ? vars.change ? context.t('{change} on the year before', vars) : context.t('Nothing in the year before')
      : vars.change ? context.t('{change} on the period before', vars) : context.t('Nothing in the period before'))
  }
  if (goal && now !== undefined) {
    more.goal = { value: written(goal), amount: goal, share: Math.max(0, now / goal) }
    vars.goal = more.goal.value
    vars.percent = `${context.number(Math.round((now / goal) * 100))}%`
    vars.left = written(Math.max(0, goal - now))
    usual.push(context.t('{percent} of {goal}', vars))
  }
  if (line) more.series = line.bars

  const note = pick.note ? context.t(pick.note, vars) : usual.length ? usual.join(' · ') : plain.note
  return { ...plain, ...more, ...(note ? { note } : {}) }
}

export const readList = (asked: Context, pick: ListPick): Promise<ListReading & { href: string }> =>
  bounded(asked, `a list of ${sourceName(pick)}`, () => listOf(asked, pick))

const listOf = async (asked: Context, given: ListPick): Promise<ListReading & { href: string }> => {
  const pick = ranged(asked, given, 'list')
  const { source, narrowed, context } = await from(asked, pick, 'list')
  await sound(context, source, pick, 'list')
  const list = source.lists?.[pick.list ?? Object.keys(source.lists ?? {})[0]]
  // a table is of the source's fields and needs no list of it
  const columns = (pick.columns ?? []).filter(column => source.columns?.[column])
  if (!list && !columns.length) throw new Misconfigured([{ text: '{source} has no list to show', vars: { source: source.slug } }])
  const { selection } = chosen(context, source, pick, list?.filter, narrowed)
  const limit = Math.max(1, Math.min(20, Number(pick.limit) || 6))
  if (columns.length || !list) return { href: context.list(source.slug, selection.filter), ...await tableOf(context, source, selection, columns, pick.sort, limit) }
  return { href: context.list(source.slug, selection.filter), ...await list.read({ context, selection, source, limit }) }
}

const text = (label: unknown, context: Context) =>
  typeof label === 'string' ? context.t(label) : label && typeof label === 'object' ? context.t(label as Record<string, string>) : ''

/** What the values of a field are called: the labels of a select's options, the titles of what a relationship points at. */
const called = async (context: Context, source: AnySource, field: string, keys: string[]) => {
  const names = new Map<string, string>()
  const config = located(context.payload.collections[source.slug as CollectionSlug].config.flattenedFields, field)?.field
  if (config?.type === 'select' || config?.type === 'radio') {
    for (const option of config.options) {
      if (typeof option === 'string') names.set(option, context.t(option))
      else names.set(option.value, text(option.label, context) || option.value)
    }
  }
  if (config?.type === 'checkbox') {
    names.set('true', context.t('Yes'))
    names.set('false', context.t('No'))
  }
  if ((config?.type === 'relationship' || config?.type === 'upload') && typeof config.relationTo === 'string' && keys.length) {
    const related = config.relationTo as CollectionSlug
    const title = context.payload.collections[related].config.admin.useAsTitle ?? 'id'
    // read as the person looking, also for a widget that reads its own records with the server's access: what they
    // may not open stays a number
    const found = await context.payload.find({
      ...context.as, overrideAccess: false, collection: related, pagination: false, limit: keys.length,
      where: { id: { in: keys } }, select: { [title]: true } as never,
    }).catch(() => ({ docs: [] }))
    for (const doc of found.docs as unknown as Record<string, unknown>[]) names.set(String(doc.id), String(doc[title] ?? doc.id))
  }
  return names
}

/** A table of the fields asked for: a row to a record, and in each column what the record says there, as the admin would say it. */
const tableOf = async (context: Context, source: AnySource, selection: Selection, columns: string[], sort: string | undefined, limit: number): Promise<ListReading> => {
  const by = sort && source.columns?.[sort.replace(/^-/, '')] ? sort : source.date ? `-${source.date}` : '-id'
  const fields = context.payload.collections[source.slug as CollectionSlug].config.flattenedFields
  const kinds = columns.map(column => located(fields, column)?.field.type ?? (source.dates?.[column] ? 'date' : 'text'))
  // an amount is written as the measure that adds it up is, in the currency its record is in
  const amounts = columns.map(column => (source.measures as Record<string, Measure>)[column]?.amount)
  const select = [...new Set([...columns, ...amounts.flatMap(amount => amount?.select ?? [])])]
  const [docs, found] = await Promise.all([
    fetched<Record<string, unknown> & { id: number | string }>(context, source, selection, select, { limit, sort: by }),
    counted(context, source, selection),
  ])
  const named = await Promise.all(columns.map((column, index) => (['select', 'radio', 'checkbox', 'relationship', 'upload'].includes(kinds[index])
    ? called(context, source, column, [...new Set(docs.map(doc => valued(doc, column)).filter(value => value !== undefined && value !== null).map(String))])
    : undefined)))
  const said = (doc: Record<string, unknown>, index: number) => {
    const value = valued(doc, columns[index])
    if (value === undefined || value === null || value === '') return ''
    if (named[index]) return named[index].get(String(value)) ?? String(value)
    if (kinds[index] === 'date') return context.day(context.date(String(value)))
    if (kinds[index] === 'number' && typeof value === 'number') {
      const amount = amounts[index]
      return amount?.format === 'money' ? context.money(value, currencyOf(context, amount, doc as never)) : amount?.format && context.format ? context.format(value, amount.format) : context.number(value)
    }
    return String(value)
  }
  return {
    note: found ? context.t('{count} in all', { count: found }) : '',
    tone: 'calm',
    columns: columns.map(column => context.t(source.columns![column])),
    rows: docs.map(doc => {
      const cells = columns.map((_, index) => said(doc, index))
      return { title: cells[0] || `#${doc.id}`, detail: cells.slice(1).filter(Boolean).join(' · '), cells, href: context.edit(source.slug, doc.id) }
    }),
    empty: context.t('Nothing here yet'),
  }
}

/** What a record has in a field; of a relationship, the id of what it points at. */
const valued = (doc: Record<string, unknown>, path: string) => {
  const value = at(doc, path)
  return value && typeof value === 'object' && 'id' in value ? (value as { id: unknown }).id : value
}

const MOST = 8
const EVERY: readonly Every[] = ['day', 'week', 'month']
/** As many bars as a chart over time draws: a day for each of a year, and no more. */
const BARS = 370
/** As many series as a chart tells apart: what is left over is one more. */
const SERIES = 5

type Row = Record<string, unknown>

export const readChart = (asked: Context, pick: ChartPick): Promise<ChartReading> =>
  bounded(asked, `a chart of ${sourceName(pick)}`, () => chartOf(asked, pick))

const chartOf = async (asked: Context, given: ChartPick): Promise<ChartReading> => {
  const pick = ranged(asked, given, 'chart')
  const { source, narrowed, context, linked } = await from(asked, pick, 'chart')
  await sound(context, source, pick, 'chart')
  const picked = [pick.measure].flat()
  const measures = picked.map(one => measureOf(context, source, one))
  const lacking = measures.findIndex(measure => !measure?.amount)
  if (lacking >= 0) throw new Misconfigured([{ text: '{source} has no measure called "{name}" that can be drawn', vars: { source: source.slug, name: String(picked[lacking] ?? 'count') } }])

  const by = pick.by && pick.by !== 'time' ? pick.by : null
  const apart = pick.series || null
  const date = dateOf(source, pick)
  // over time there has to be an end to it: a year back where nothing else is said
  let timed: Pick = pick
  if (!by) {
    const { start, end } = span(context, pick)
    const last = end ?? context.today
    // what is still to come is drawn half a year ahead
    if (pick.period === 'upcoming') timed = { ...pick, period: 'custom', from: context.today, to: after(context.today, 180) }
    else if (!start) timed = { ...pick, period: 'custom', from: `${after(`${last.slice(0, 7)}-01`, -340).slice(0, 7)}-01`, to: end ?? undefined }
  }

  // the bars there are, and which of them a record belongs to. `keys` of none is whatever no other bar has.
  let slots: { label: string; keys?: string[]; href?: string }[] = []
  let every: Every = 'month'
  if (!by) {
    const { start: from, end } = span(context, timed)
    const start = from as string
    const last = end && end < context.today ? end : end ?? context.today
    // by day up to two months, by month beyond, unless it says what a bar is
    every = EVERY.includes(pick.every as Every) ? pick.every as Every : (new Date(last).getTime() - new Date(start).getTime()) / 86400000 <= 62 ? 'day' : 'month'
    const first = every === 'day' ? start : every === 'week' ? weekOf(start, context.weekStartsOn) : `${start.slice(0, 7)}-01`
    // every month, week or day in the period has its bar, also the empty ones; no more of them than can be drawn
    for (let at = new Date(`${first}T00:00:00Z`); at.toISOString().slice(0, 10) <= last && slots.length < BARS;) {
      const key = at.toISOString().slice(0, every === 'month' ? 7 : 10)
      slots.push({ label: every === 'month' ? context.month(key) : context.day(key), keys: [key] })
      if (every === 'month') at.setUTCMonth(at.getUTCMonth() + 1)
      else at.setUTCDate(at.getUTCDate() + (every === 'week' ? 7 : 1))
    }
  }
  // what the records are told apart by: first what a bar stands for, then what a series does
  const dims: Dim[] = [by ? { field: by } : { date, every, weekStartsOn: context.weekStartsOn }, ...(apart ? [{ field: apart }] : [])]

  // money is drawn in one currency; what is in another is said, not added
  let main = (typeof pick.currency === 'string' && pick.currency ? pick.currency : context.currency).toUpperCase()
  // settled by the first measure of money that is read: the others are drawn in the same
  let settled = typeof pick.currency === 'string' && !!pick.currency
  // of a field, only what is drawn is told apart, the rest is one: the first few values, by what the first measure
  // makes of them; the other measures are told apart by the same values, to stand beside them. A date tells every
  // day or month apart.
  const keepOf = (bars?: string[]): Keep[] => [by ? bars ?? MOST : undefined, ...(apart ? [SERIES] : [])]
  const read = async (measure: Measure, keep: Keep[]) => {
    const amount = measure.amount as Amount<Row>
    const { selection } = chosen(context, source, timed, measure.filter, narrowed)
    const tally = await tallied(context, source, selection, amount, dims, keep)
    const money = amount.format === 'money'
    const each = new Map<string, Cell[]>()
    if (money) for (const cell of tally.over()) if (cell.count) each.set(cell.currency, [...(each.get(cell.currency) ?? []), cell])
    // nothing in the project's own currency: a chart of the one most records are in says more than an empty one
    if (money && !settled && each.size && !each.has(main)) main = [...each].sort(([a, one], [b, other]) => countOf(other) - countOf(one) || a.localeCompare(b))[0][0]
    if (money) settled = true
    const over = (...which: number[]) => (money ? tally.over(...which).filter(cell => cell.currency === main) : tally.over(...which))
    const found = countOf(over())
    return {
      measure, amount, selection, over, found, cut: tally.cut,
      left: countOf(tally.over()) - found,
      // what the rest comes to, each in its own currency
      others: new Map([...each].filter(([currency]) => currency !== main).map(([currency, cells]) => [currency, made(amount.how, cells)])),
      total: made(amount.how, over()),
      show: (value: number) => shown(context, amount.format, new Map([[amount.format === 'money' ? main : '', value]])),
    }
  }
  // each measure has its own records: one may count only some of them. Split by a field, the others wait for the
  // first, which says what the bars are.
  const [head, ...others] = measures as Measure[]
  const waits = others.length && !settled && (measures as Measure[]).some(measure => (measure.amount as Amount<Row>).format === 'money')
  const all = waits && !by
    ? [await read(head, keepOf()), ...await Promise.all(others.map(measure => read(measure, keepOf())))]
    : by && others.length
    ? await read(head, keepOf()).then(async one => [one, ...await Promise.all(others.map(measure => read(measure, keepOf(ranking(one.amount.how, one.over(0)).slice(0, MOST).map(([key]) => key)))))])
    : await Promise.all((measures as Measure[]).map(measure => read(measure, keepOf())))
  const [first] = all
  const { selection } = first

  const left = Math.max(...all.map(one => one.left))
  const note = [
    // of several, each says its own
    all.length > 1 ? '' : first.show(first.total),
    // of one measure, what the rest comes to; of several, how many records it is
    left && all.length === 1 && first.others.size ? context.t('{amounts} in other currencies not drawn', { amounts: context.total(first.others) })
      : left ? context.t('{count} in another currency left out', { count: left }) : '',
    // more than can be read at once: said, so the chart is not taken for all of them
    all.some(one => one.cut) ? context.t('Only the first {count} are counted', { count: context.number(recordsOf(context)) }) : '',
  ].filter(Boolean).join(' · ')
  const href = linked ? context.list(source.slug, selection.filter) : undefined
  const empty = context.t('Nothing to show yet')
  if (all.every(one => !one.found)) return { note, href, empty, bars: [] }

  /** What was added up, under whichever of its headings is asked for. */
  const under = (cells: Cell[], heading: number) => {
    const each = new Map<string, Cell[]>()
    for (const cell of cells) each.set(cell.keys[heading], [...(each.get(cell.keys[heading]) ?? []), cell])
    return each
  }
  // the most first, and of two that come to the same the one that is first by name, however they were read; what
  // the tally did not tell apart is none of them, and always among what is left over
  const ranked = (cells: Cell[]) => ranking(first.amount.how, cells)

  // what is drawn at once: the measures, or the records of the one measure told apart by what they have in a field.
  // `cells` are what each comes to bar by bar.
  let parts = all.map((one, index) => ({
    key: typeof picked[index] === 'string' ? picked[index] as string : calcOf(picked[index])?.map(part => (typeof part === 'string' ? part : `formula-${index + 1}`)).join('-') ?? 'count',
    label: context.t(one.measure.label), total: one.total, cells: one.over(0), amount: one.amount, show: one.show,
  }))
  if (apart) {
    const most = ranked(first.over(1))
    const top = most.slice(0, SERIES)
    const names = await called(context, source, apart, top.map(([key]) => key).filter(Boolean))
    const each = under(first.over(0, 1), 1)
    const rest = [...most.slice(SERIES).map(([key]) => key), REST].flatMap(key => each.get(key) ?? [])
    parts = [
      ...top.map(([key, total]) => ({ key: key || '_none', label: key ? names.get(key) ?? `#${key}` : context.t('None'), total, cells: each.get(key) ?? [], amount: first.amount, show: first.show })),
      // what is left over is made one the same way: the average of the rest, not the sum of their averages
      ...(rest.length ? [{ key: '_other', label: context.t('Other'), total: made(first.amount.how, first.over(1).filter(cell => !top.some(([key]) => key === cell.keys[0]))), cells: rest, amount: first.amount, show: first.show }] : []),
    ]
  }

  if (by) {
    // the most of the first measure come first
    const most = ranked(first.over(0)).slice(0, MOST)
    const names = await called(context, source, by, most.map(([key]) => key).filter(Boolean))
    slots = most.map(([key]) => ({
      label: key ? names.get(key) ?? `#${key}` : context.t('None'), keys: [key],
      ...(linked ? { href: context.list(source.slug, (key ? selection.and({ [by]: { equals: key } }) : selection.and({ [by]: { exists: false } })).filter) } : {}),
    }))
    slots.push({ label: context.t('Other') })
  }

  const named = new Set(slots.flatMap(slot => slot.keys ?? []))
  const barsOf = (cells: Cell[], amount: Amount<Row>, show: (value: number) => string, links: boolean): Bar[] => {
    const each = under(cells, 0)
    return slots.map(slot => {
      // what is left over is made one the same way: the average of the rest, not the sum of their averages
      const value = made(amount.how, slot.keys ? slot.keys.flatMap(key => each.get(key) ?? []) : [...each].flatMap(([key, mine]) => (named.has(key) ? [] : mine)))
      // over time a day of nothing says nothing
      return { label: slot.label, amount: value, shown: value || by ? show(value) : '', ...(links && slot.href ? { href: slot.href } : {}) }
    })
  }
  let bars = barsOf(first.over(0), first.amount, first.show, true)
  const several = parts.length > 1 || !!apart
  let series = several ? parts.map(part => ({ part, bars: barsOf(part.cells, part.amount, part.show, false) })) : []
  // nothing is left over unless something is
  const over = by ? slots.length - 1 : -1
  if (over >= 0 && ![bars, ...series.map(one => one.bars)].some(drawn => drawn[over].amount)) {
    bars = bars.slice(0, over)
    series = series.map(one => ({ ...one, bars: one.bars.slice(0, over) }))
  }
  if (!several) return { note, href, empty, bars }

  // what counts the same thing is drawn against the same height
  const peakOf = (drawn: Bar[]) => Math.max(...drawn.map(bar => Math.abs(bar.amount)), 0)
  const alike = parts.every(part => sameFormat(part.amount.format, first.amount.format))
  const shared = Math.max(...series.map(one => peakOf(one.bars)), 0)
  return {
    note, href, empty, bars,
    series: series.map(({ part, bars: drawn }) => ({ key: part.key, label: part.label, total: part.show(part.total), peak: alike ? shared : peakOf(drawn), bars: drawn })),
    // parts of one whole stand on one another
    stacked: !!apart && (!first.amount.how || first.amount.how === 'sum'),
  }
}
