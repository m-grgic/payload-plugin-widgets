import type { CollectionSlug, FlattenedField, Payload, PayloadRequest } from 'payload'
import { found } from './formula'
import { sourceCalled, type Settings, type Widget } from './options'
import { MANY } from './tally'
import { accessArgs } from './versions'
import type { AnySource, Format, Label, Measure, Vars } from './types'

// What the plugin made of the config, for the page that lists it (see ./components/Inspector): every source with the
// names a widget picks from it, the ready-made widgets, the views and the settled options. Names and labels only:
// nothing here reads a record, or asks the database anything.
// Nothing here may import a component: this is read by the Payload config.

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Loose = any

/** Where the page is in the admin, and what its view is kept under in the config. */
export const INSPECTOR = { key: 'widgets', path: '/widgets' } as const

/**
 * Whether the page is for whoever makes the request. With an access of the project's own, whoever it lets; without
 * one, whoever is signed in and may use the admin. Nobody where the plugin was told `inspector: false`, or was told
 * nothing and runs in production.
 */
export const mayInspect = async (settings: Settings, req: PayloadRequest, canAccessAdmin: boolean): Promise<boolean> => {
  const { inspector } = settings
  if (!inspector) return false
  if (typeof inspector !== 'function') return !!req.user && canAccessAdmin
  try {
    // of no collection: it is asked of the page itself
    return !!await inspector(accessArgs(req, INSPECTOR.key))
  } catch {
    return false
  }
}

/** Something said with what fills it in, for the page to say in the language of whoever looks. */
export interface Why { text: string; vars?: Vars }

/**
 * How a measure comes to its number: counted, added up by the database, read record by record (with why the
 * database is not asked), or worked out by a function of its own, which nothing can be said of.
 */
export interface Reckoning { how: 'counted' | 'database' | 'records' | 'own'; why?: Why }

/** The hooks of a collection that make a find come to something else than the database holds, as ./tally has them. */
const HOOKED = ['beforeOperation', 'beforeRead', 'afterRead', 'afterOperation'] as const
/** What the database can add up, and what it can test in a formula's `when`. */
const HELD = ['number', 'select', 'radio', 'checkbox', 'text', 'relationship', 'upload']

/** Whether the database holds a field just as a record shows it: the same that `columnOf` in ./tally asks. */
const held = (fields: FlattenedField[], path: string, types: string[]) => {
  const where = found(fields, path)
  const field = where?.field as Loose
  if (!where || where.rows || !types.includes(field.type) || field.hasMany) return false
  if (where.way.some((one: Loose) => one.localized || one.virtual || one.access?.read || one.hooks?.afterRead?.length)) return false
  return !((field.type === 'relationship' || field.type === 'upload') && typeof field.relationTo !== 'string')
}

/**
 * How a measure of a source is reckoned, as ./tally decides it when the measure is read: this says the same of the
 * measure by itself. A chart that splits it by a field the database does not hold as it is shown reads the records
 * all the same.
 */
export const reckoning = (payload: Payload, settings: Pick<Settings, 'sums'>, source: AnySource, measure: Measure): Reckoning => {
  const { amount } = measure
  if (!amount) return { how: 'own' }
  if (measure.counts) return { how: 'counted' }
  const records = (text?: string, vars?: Vars): Reckoning => ({ how: 'records', ...(text ? { why: { text, ...(vars ? { vars } : {}) } } : {}) })
  const { plain } = amount
  // what a function makes of a record only reading it tells
  if (!plain) return records()
  if (settings.sums === 'records') return records('sums is "records"')
  if (source.draft) return records('the collection keeps drafts')
  if ((payload.db as { name?: string } | undefined)?.name !== 'postgres') return records('the database is not Postgres')
  const config = payload.collections?.[source.slug as CollectionSlug]?.config
  if (!config || HOOKED.some(hook => (config.hooks as Loose)?.[hook]?.length)) return records('the collection has hooks on what is read')
  const fields = config.flattenedFields ?? []
  const currency = plain.currency && amount.format === 'money' ? plain.currency : undefined
  const unheld = amount.select.filter(path => path !== currency).find(path => !held(fields, path, HELD))
    ?? (currency && !held(fields, currency, ['text', 'select', 'radio']) ? currency : undefined)
  if (unheld) return records('"{name}" is not a column the database holds as it is shown', { name: unheld })
  return { how: 'database' }
}

interface Named { name: string; label?: Label }

export interface InspectedSource {
  name: string
  slug: string
  label?: Label
  declared: boolean
  /** What it says of itself, each as it is written in a source: `date: 'issuedAt'`, `aliases: ['bills']`. */
  says: [string, unknown][]
  filters: Named[]
  measures: (Named & { format?: Format; filter?: string; reckoning: Reckoning })[]
  lists: (Named & { filter?: string })[]
  groups: Named[]
  dates: Named[]
  scopes: Named[]
}

export interface InspectedWidget {
  slug: string
  /** The function it is made with: `figure`, `list`, `chart`, or `widget` for one of the project's own. */
  kind: 'figure' | 'list' | 'chart' | 'widget'
  source?: string
  label?: Label
  width?: string
  /** What it picks, each as it is written in the widget; the component of one of the project's own. */
  shows: [string, unknown][]
}

export interface Inspected {
  options: [string, unknown][]
  sources: InspectedSource[]
  widgets: InspectedWidget[]
  views: { name: string; kind: string; label: Label; Component: string }[]
}

const named = (labels: Record<string, unknown> | undefined): Named[] =>
  Object.entries(labels ?? {}).map(([name, label]) => ({ name, ...(typeof label === 'string' || (label && typeof label === 'object') ? { label: label as Label } : {}) }))

const sourceOf = (payload: Payload, settings: Settings, name: string, source: AnySource): InspectedSource => ({
  name,
  slug: source.slug,
  ...(source.label ? { label: source.label } : {}),
  declared: settings.declared.includes(name),
  says: [
    ...(source.aliases?.length ? [['aliases', source.aliases] as [string, unknown]] : []),
    ['date', source.date ?? 'createdAt'],
    ...(source.draft ? [['draft', true] as [string, unknown]] : []),
    ...(source.discover === false ? [['discover', false] as [string, unknown]] : []),
  ],
  filters: Object.entries(source.filters as Record<string, { label?: Label }>).map(([filter, { label }]) => ({ name: filter, label })),
  measures: Object.entries(source.measures as Record<string, Measure>).map(([measure, made]) => ({
    name: measure, label: made.label,
    ...(made.amount ? { format: made.amount.format } : {}),
    ...(made.filter ? { filter: made.filter } : {}),
    reckoning: reckoning(payload, settings, source, made),
  })),
  lists: Object.entries((source.lists ?? {}) as Record<string, { label?: Label; filter?: string }>).map(([list, { label, filter }]) => ({ name: list, label, ...(filter ? { filter } : {}) })),
  groups: named(source.groups),
  dates: named(source.dates),
  // how one narrows it is a function: only what it is called is told
  scopes: Object.keys(source.scopes ?? {}).map(scope => ({ name: scope })),
})

/** What is there but is not told: the records a widget is narrowed to, a store. */
const UNTOLD = Symbol('untold')

/** What a widget picks, without the records it is narrowed to: a `where` is told to be there, not what it says. */
const shown = (show: Record<string, unknown>): [string, unknown][] =>
  Object.entries(show).filter(([, value]) => value !== undefined).map(([key, value]) => [key, key === 'where' ? UNTOLD : value])

const widgetOf = (settings: Settings, widget: Widget): InspectedWidget => {
  const kept = { slug: widget.slug, ...(widget.label ? { label: widget.label } : {}), ...(widget.width ? { width: widget.width } : {}) }
  if (widget.kind === 'own') return { ...kept, kind: 'widget', shows: [['Component', widget.Component], ['size', widget.size]] }
  // by the name the source is kept under, which is what a widget set up in the drawer keeps
  // (a declared one is kept with what was found in its collection added: it is known by its filters, which are still its own)
  const given = widget.source
  const source = typeof given === 'string' ? sourceCalled(settings.sources, given) : given
  const name = Object.entries(settings.sources).find(([, one]) => one === source || one.filters === source?.filters)?.[0] ?? (typeof given === 'string' ? given : given.slug)
  return {
    ...kept, kind: widget.kind, source: name,
    shows: [...shown(widget.show), ...(widget.overrideAccess ? [['overrideAccess', true] as [string, unknown]] : []), ...(widget.after ? [['after', widget.after] as [string, unknown]] : [])],
  }
}

/** Everything the page lists. The options are told as they were settled, each default filled in. */
export const inspected = (payload: Payload, settings: Settings): Inspected => ({
  options: [
    ['timeZone', settings.timeZone],
    ['weekStartsOn', settings.weekStartsOn],
    ['currency', settings.currency],
    ['sums', settings.sums],
    ['cache', settings.store ? { seconds: settings.cache, store: UNTOLD } : settings.cache],
    ['limits', { records: settings.limits.records ?? MANY, ...(settings.limits.groups ? { groups: settings.limits.groups } : {}), ...(settings.limits.timeoutMs ? { timeoutMs: settings.limits.timeoutMs } : {}) }],
    ['tools', settings.tools],
    ['userWidgets', settings.userWidgets === false ? false : {
      ...(settings.userWidgets.kinds ? { kinds: settings.userWidgets.kinds } : {}),
      ...(settings.userWidgets.sources ? { sources: settings.userWidgets.sources } : {}),
    }],
  ],
  sources: Object.entries(settings.sources).map(([name, source]) => sourceOf(payload, settings, name, source)),
  widgets: settings.widgets.map(widget => widgetOf(settings, widget)),
  views: Object.entries(settings.views).map(([name, view]) => ({ name, kind: view.kind, label: view.label, Component: view.Component })),
})

/**
 * A value as it is written in the config: `'UTC'`, `20000`, `['figure', 'chart']`, `{ records: 20000 }`. What is
 * there but not told (a `where`, a store) is `{ … }`.
 */
export const written = (value: unknown): string => {
  if (value === UNTOLD) return '{ … }'
  if (typeof value === 'string') return `'${value.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`
  if (Array.isArray(value)) return `[${value.map(written).join(', ')}]`
  if (value && typeof value === 'object') {
    const entries = Object.entries(value).filter(([, inner]) => inner !== undefined && typeof inner !== 'function')
    return entries.length ? `{ ${entries.map(([key, inner]) => `${/^[A-Za-z_$][\w$]*$/.test(key) ? key : written(key)}: ${written(inner)}`).join(', ')} }` : '{}'
  }
  return String(value)
}
