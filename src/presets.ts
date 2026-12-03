import type { AnySource, Label, Measure } from './types'

// The ready choices the drawer offers for a source: each fills the fields of a widget in one press, and is made of
// what the source has (its measures, filters, lists and what it can be split by). A choice is kept as the drawer
// keeps it, `source.name`, and everything a preset has a say in is set, so that one pressed after another leaves
// nothing of the first. Nothing here may import a component: this is read by the Payload config.

/** One of them: what it is called, in parts that are said one after the other, and what it sets the fields to. */
export interface Preset { label: Label[]; values: Record<string, unknown> }

/** How many of a kind are offered at most. */
export const MOST_PRESETS = 6

const some = <T>(parts: Record<string, T> | undefined, most: number, keep: (part: T) => boolean = () => true) =>
  Object.entries(parts ?? {}).filter(([, part]) => keep(part)).slice(0, most)

/** What can be added up of each record: not the count, which is what a widget shows without a measure. */
const amount = (measure: Measure) => !!measure.amount && !measure.counts

/**
 * The presets of one source for the drawer's widget of a slug (`figure`, `records` or `chart`): none for any other.
 * `label` says the plugin's own words in the admin's languages, as the fields are said.
 */
export const presetsOf = (slug: string, name: string, source: AnySource, label: (english: Label) => Label = english => english): Preset[] => {
  const of = (key: string) => `${name}.${key}`
  const many = label((source.measures as Record<string, Measure>).count?.label ?? 'How many')
  const measures = some(source.measures as Record<string, Measure>, 2, amount)
  const filters = some(source.filters as Record<string, { label: Label }>, 2)
  const when = { period: 'all', date: null, from: null, to: null }

  if (slug === 'figure') {
    const base = { filter: null, measure: null, calc: 'sum', ...when, compare: null }
    const month = { period: 'month', compare: 'previous' }
    return [
      { label: [many, label('This month')], values: { ...base, ...month } },
      ...measures.map(([key, measure]) => ({ label: [label(measure.label), label('This month')], values: { ...base, ...month, measure: of(key) } })),
      { label: [many, label('Any time')], values: base },
      ...filters.map(([key, filter]) => ({ label: [many, label(filter.label)], values: { ...base, filter: of(key) } })),
    ].slice(0, MOST_PRESETS)
  }

  if (slug === 'records') {
    const base = { list: null, filter: null, columns: null, sort: null }
    const lists = some(source.lists as Record<string, { label: Label }> | undefined, 3)
    return [
      ...(lists.length ? lists.map(([key, list]) => ({ label: [label(list.label)], values: { ...base, list: of(key) } })) : [{ label: [label('The latest')], values: base }]),
      ...filters.map(([key, filter]) => ({ label: [label(filter.label)], values: { ...base, ...(lists[0] ? { list: of(lists[0][0]) } : {}), filter: of(key) } })),
    ].slice(0, MOST_PRESETS)
  }

  if (slug === 'chart') {
    const base = { filter: null, measure: null, calc: 'sum', by: 'time', series: null, ...when, every: null }
    const year = { period: 'last12', every: 'month' }
    const groups = some(source.groups as Record<string, Label> | undefined, 2)
    return [
      { label: [many, label('The last 12 months')], values: { ...base, ...year } },
      ...measures.slice(0, 1).map(([key, measure]) => ({ label: [label(measure.label), label('The last 12 months')], values: { ...base, ...year, measure: of(key) } })),
      ...groups.map(([key, group]) => ({ label: [many, label(group)], values: { ...base, by: of(key) } })),
      ...measures.slice(0, 1).flatMap(([key, measure]) => groups.slice(0, 1).map(([split, group]) => ({ label: [label(measure.label), label(group)], values: { ...base, measure: of(key), by: of(split) } }))),
      ...groups.slice(0, 1).map(([key, group]) => ({ label: [label(group), label('The last 12 months')], values: { ...base, ...year, series: of(key) } })),
    ].slice(0, MOST_PRESETS)
  }

  return []
}

/** The presets of every source, by the name the source is chosen by. */
export const presets = (slug: string, sources: Record<string, AnySource>, label?: (english: Label) => Label): Record<string, Preset[]> =>
  Object.fromEntries(Object.entries(sources).map(([name, source]) => [name, presetsOf(slug, name, source, label)]))
