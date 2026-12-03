import type { CollectionConfig, CollectionSlug, Config, PayloadRequest, Plugin, Widget } from 'payload'
import { SHARED, SHARED_WIDGET, sharedCollection, sharingOf } from './share'
import { getFromImportMap } from 'payload/shared'
import { elevatedProblems, fieldProblems, fieldsInConfig, figureProblems, inWords, Misconfigured, misspelt, nameProblems, noSource, seriesProblems, slugProblems, stamped, viewProblems, type Problem } from './check'
import { component, said, setUp, sharedWidget } from './fields'
import { INSPECTOR } from './inspect'
import { bounds, layoutFor } from './layout'
import { forgotten, MANY } from './tally'
import { offered } from './users'
import { KEY, settled, sourceCalled, type Options, type Settings, type Sources } from './options'

// Dashboard widgets that read from the collections. Without anything declared, every collection is a source as its
// fields describe it: how many, a sum for each number, a group for each select and relationship, the latest. Anybody
// can add a figure, a list or a chart of one to their dashboard, filtered as the admin's lists are, and one is put
// there ready-made by the collection's slug:
//
//   plugins: [widgetsPlugin({
//     sources: { media: false },
//     widgets: [
//       figure('tasks', { label: 'Open tasks', where: { status: { not_equals: 'done' } } }),
//       figure('tasks', { label: 'Longest task', measure: { max: 'estimatedTime' } }),
//     ],
//   })]
//
// A filter can name a moment where a date would stand still (`{ dueDate: { less_than: 'today' } }`, see ./when), and
// a collection or a field can say of itself what it is to the widgets, under `custom.widgets` (see ./discover).
// A widget set up with what is not there stops the config from being built, and says what was probably meant.
//
// What cannot be found is declared: a source says what else of a collection is worth looking at; a widget picks
// from it, and the names it picks are checked against what the source declares:
//
//   const invoices = source('invoices', {
//     label: 'Invoices', access: ({ req }) => req.user?.role === 'admin', date: 'issuedAt',
//     filters: { unpaid: { where: { paid: { equals: false } } }, overdue: { where: { dueDate: { less_than: 'today' } } } },
//     measures: { total: { sum: 'total', format: 'money' }, average: { avg: 'total', format: 'money' } },
//     groups: { client: 'Client' },
//   })
//
//   plugins: [widgetsPlugin({
//     sources: { invoices },
//     widgets: [
//       figure(invoices, { label: 'Unpaid invoices', filter: 'unpaid', measure: 'total' }),
//       chart(invoices, { label: 'Invoiced by client', measure: 'total', by: 'client' }),
//     ],
//   })]
//
// Besides the ready-made ones, anybody can add a figure, a list or a chart to their dashboard and set it up in its
// drawer from the same sources. The same three can stand on any other page: see ./components. Where the tiles are
// not what is wanted, `readFigure`, `readList` and `readChart` give what they would show, to draw any other way;
// `widget` puts a component of your own among the ready-made ones. A figure can be set against the period before
// (`compare: 'previous'`) and against a goal (`goal: 5000`), and says of them what its `note` asks. A chart is bars, columns, a line, an area, a donut or shares of the whole (`as: 'columns'`),
// and any of the three kinds can be drawn by a component of your own, given under `views` and asked for the same way. Everything is read with the access of whoever
// is looking; `access` on a source or a widget says who else it is not for, as Payload asks it of a collection, and a
// figure or a chart that is to say more than its reader may open says so with `overrideAccess`.
// Nothing here may import a component: this is read by the Payload config.
// The tiles bring their own styles and follow the admin's theme; ./widgets.css lists the variables, the classes
// and the attributes a project restyles them by.

// What a project uses, as the README tells of it; what only a source written by hand needs is in ./exports/advanced.
export { chart, figure, list, widget } from './options'
export type { Action, ChartOptions, FigureOptions, Home, ListOptions, Options, Sources, Widget as WidgetDefinition } from './options'
export type { CollectionHint, FieldHint } from './discover'
export type { Layout } from './layout'
export type { CacheStore } from './store'
export type { Sharing } from './share'
export type { Moment } from './when'
export { PLURALS, STRINGS, type Dictionary, type Plurals, type WidgetString } from './strings'
export type { Problem, ProblemCode } from './check'
export { Misconfigured, readChart, readFigure, readList, TimedOut, Unavailable } from './data'
export type { Bar, ChartReading, Series } from './read'
export { amountOf, anyOf, count, PERIODS, raw, reckoned, records, rows, selected, Selection, source, sum, VIEWS } from './types'
export { counted } from './tally'
export type {
  Access, Amount, AnySource, Aside, Asked, Calc, Compare, Compared, Condition, Context, Doc, Every, FieldWhere, FigureReading, Fields, Filter, Format, Formula, From, Kind,
  Label, List, ListReading, Measure, MeasureSpec, More, Narrowing, Numbers, Paths, Period, Point, RawWhere, ReadChartOptions, ReadFigureOptions,
  ReadListOptions, Reading, Reckoned, Row, Selected, Sort, Source, Test, Tone, Tones, Bound, Vars, View, Viewer, WhereOf,
} from './types'

const listed = (found: [string, Problem][]) => found.map(([slug, problem]) => `  - "${slug}"${problem.path ? ` at ${problem.path}` : ''}: ${inWords(problem)}`).join('\n')

/** Problems as one error, each told where in the options it is: `widgets.overdue.where.dueDate.less_than`, `sources.orders.groups.custmer`. */
const thrown = (found: [string, Problem][], what: string) => new Misconfigured(
  found.map(([where, problem]) => ({ ...problem, path: [where, problem.path].filter(Boolean).join('.') })),
  `widgetsPlugin: ${what}\n${listed(unprefixed(found))}`,
)

/** What is said of widgets and of sources, by what is wrong with them: set up with what is not there, or called what is taken. */
const told = (found: [string, Problem][]) => {
  const slugs = found.filter(([, problem]) => problem.code === 'duplicate-slug' || problem.code === 'reserved-slug').length
  const widgets = found.filter(([where]) => where.startsWith('widgets.')).length - slugs
  const sources = found.length - widgets - slugs
  const unset = [
    ...(widgets ? [widgets === 1 ? 'a widget is' : 'some widgets are'] : []),
    ...(sources ? [sources === 1 ? 'a source is' : 'some sources are'] : []),
  ].join(' and ')
  return [
    ...(unset ? [`${unset} set up with what is not there`] : []),
    ...(slugs ? [slugs === 1 ? 'a widget is called by a slug that is taken' : 'some widgets are called by slugs that are taken'] : []),
  ].join(', and ')
}

const unprefixed = (found: [string, Problem][]): [string, Problem][] => found.map(([where, problem]) => [where.replace(/^(widgets|sources)\./, ''), problem])

/** The ready-made widgets that pick a source, or a name from one, that is not there: found as the config is built. */
const misnamed = (settings: Settings): [string, Problem][] => settings.widgets.flatMap((widget): [string, Problem][] => {
  if (widget.kind === 'own') return []
  const source = typeof widget.source === 'string' ? sourceCalled(settings.sources, widget.source) : widget.source
  if (!source) return [[`widgets.${widget.slug}`, noSource(String(widget.source), settings.sources)]]
  return [
    ...elevatedProblems(widget.kind, widget, source),
    ...nameProblems(source, widget.show, widget.kind), ...viewProblems(widget.kind, widget.show.as, settings.views),
    ...(widget.kind === 'figure' ? figureProblems(widget.show as never) : []),
    ...(widget.kind === 'chart' ? seriesProblems(widget.show) : []),
  ].map(problem => [`widgets.${widget.slug}`, problem])
})

/** After the plugins that leave their order open, so the collections they add are sources as well. */
const ORDER = 100

export const widgetsPlugin = <const G extends Sources = Sources>(options: Options<G> = {}): Plugin => Object.assign((config: Config): Config => {
  const settings = settled(options, config)
  const strict = options.strict !== false
  const dashboard = config.admin?.dashboard
  const sharing = sharingOf(settings)
  if (sharing && config.collections?.some(collection => collection.slug === SHARED)) throw new Error(`widgetsPlugin: \`userWidgets.share\` keeps the shared widgets in a collection called "${SHARED}", and the config already has one called that`)
  const taken = { ...Object.fromEntries((dashboard?.widgets ?? []).map(widget => [widget.slug, 'the dashboard'])), ...(sharing ? { [SHARED_WIDGET]: 'the plugin' } : {}) }
  const slugs = slugProblems(settings.widgets.map(widget => widget.slug), taken).map(([slug, problem]): [string, Problem] => [`widgets.${slug}`, problem])
  const wrong = [...slugs, ...misnamed(settings), ...(strict ? fieldProblems(settings, fieldsInConfig(config)) : [])]
  if (wrong.length) throw thrown(wrong, told(wrong))
  const seen = new Set([...(config.collections ?? []).map(collection => collection.slug as string), SHARED])

  const ready: Widget[] = settings.widgets.map(widget => ({
    slug: widget.slug,
    label: settings.label(widget.label),
    // one component for all that read a source: it is told which one it stands for
    Component: widget.kind === 'own' ? widget.Component : component('ReadyWidget'),
    ...bounds(widget),
    ...(widget.fields ? { fields: said(widget.fields, settings.label) } : {}),
  }))

  // what is drawn under a widget is not a widget of Payload's: the import map has to be told of it
  const under = Object.fromEntries(settings.widgets.flatMap(widget =>
    widget.kind !== 'own' && widget.after ? [[`widgets-after-${widget.slug}`, { path: widget.after, type: 'component' as const }]] : []))
  // nor is a way of the project's own to draw one
  const views = Object.fromEntries(Object.entries(settings.views).map(([name, view]) => [`widgets-view-${name}`, { path: view.Component, type: 'component' as const }]))

  // what is kept of a collection is good until one of its records changes
  const fresh = (collection: CollectionConfig): CollectionConfig => {
    const forget = async <D>({ doc, req }: { doc: D; req: PayloadRequest }) => {
      // a store of the project's own is told as well, for the other instances of the server
      await forgotten(collection.slug, settings.store ? { store: settings.store, cache: settings.cache, req, payload: req.payload } : undefined)
      return doc
    }
    return { ...collection, hooks: { ...collection.hooks, afterChange: [...(collection.hooks?.afterChange ?? []), forget], afterDelete: [...(collection.hooks?.afterDelete ?? []), forget] } }
  }

  return {
    ...config,
    ...(settings.cache && config.collections ? { collections: config.collections.map(fresh) } : {}),
    // where the widgets somebody shares are kept: only where `userWidgets.share` says who may
    ...(sharing ? { collections: [...(settings.cache ? (config.collections ?? []).map(fresh) : config.collections ?? []), sharedCollection(settings, sharing)] } : {}),
    custom: { ...config.custom, [KEY]: settings },
    onInit: async payload => {
      await config.onInit?.(payload)
      // now with every field Payload has added: what could not be known as the config was built
      const off = fieldProblems(settings, slug => {
        const collection = payload.collections[slug as CollectionSlug]?.config
        return collection?.flattenedFields && stamped(collection, collection.flattenedFields)
      })
      if (off.length && strict) throw thrown(off, told(off))
      if (off.length) payload.logger.error(`widgetsPlugin: ${told(off)}\n${listed(unprefixed(off))}`)
      // a component the import map has not got is drawn as nothing, with a word only in the log of the page
      const map = payload.importMap
      if (map && Object.keys(map).length) {
        const paths = [...settings.widgets.flatMap(widget => (widget.kind === 'own' ? [widget.Component] : widget.after ? [widget.after] : [])), ...Object.values(settings.views).map(view => view.Component)]
        const lost = paths.filter(path => !getFromImportMap({ importMap: map, PayloadComponent: path, schemaPath: '', silent: true }))
        if (lost.length) payload.logger.error(`widgetsPlugin: the import map has not got ${lost.map(path => `"${path}"`).join(', ')}, so ${lost.length === 1 ? 'it is' : 'they are'} drawn as nothing: run \`payload generate:importmap\`, and see that each path is from the root of the project (or from admin.importMap.baseDir) and names its export after a #`)
      }
      const misspelled = misspelt(options.i18n?.translations ?? {})
      if (misspelled.length) payload.logger.warn(`widgetsPlugin: some translations are of what the widgets do not say\n${misspelled.map(([language, key, meant]) => `  - ${language} "${key}": did you mean "${meant}"?`).join('\n')}`)
      // Payload's own come after every plugin; anything else was added by one that ran later still
      const late = options.discover === false ? [] : Object.keys(payload.collections).filter(slug => !seen.has(slug) && !slug.startsWith('payload-'))
      // said once, so that a figure that stops at MANY records is not a surprise
      const adapter = (payload.db as { name?: string } | undefined)?.name
      if (adapter !== 'postgres') payload.logger.info(`widgetsPlugin: the ${adapter ?? 'unknown'} database adapter does not add up for the widgets, so sums, averages and charts are worked out from the records, at most ${settings.limits.records ?? MANY} of them`)
      if (late.length) payload.logger.warn(`widgetsPlugin: ${late.join(', ')} ${late.length === 1 ? 'was' : 'were'} added to the config after the widgets were set up, and ${late.length === 1 ? 'is no source' : 'are no sources'}: give the plugin that adds ${late.length === 1 ? 'it' : 'them'} an order below ${ORDER}`)
    },
    admin: {
      ...config.admin,
      dependencies: { ...config.admin?.dependencies, ...under, ...views },
      // the page that lists what all of this came to (see ./inspect): a view of the project's own under the same key stays
      components: {
        ...config.admin?.components,
        ...(settings.inspector ? { views: { [INSPECTOR.key]: { Component: component('Inspector'), path: INSPECTOR.path, exact: true }, ...config.admin?.components?.views } } : {}),
        // the period of the whole dashboard, chosen above it
        ...(settings.layout.range ? { beforeDashboard: [...(config.admin?.components?.beforeDashboard ?? []), component('RangeBar')] } : {}),
      },
      dashboard: {
        ...dashboard,
        // those set up in the drawer, as `userWidgets` has them
        widgets: [...(dashboard?.widgets ?? []), ...ready, ...offered(settings, setUp), ...(sharing ? offered(settings, sharedWidget) : [])],
        defaultLayout: dashboard?.defaultLayout ?? (({ req }) => layoutFor(settings, req)),
      },
    },
  }
}, { order: ORDER })
