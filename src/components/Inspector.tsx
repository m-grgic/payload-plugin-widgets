import React from 'react'
import type { AdminViewServerProps } from 'payload'
import { notFound } from 'next/navigation.js'
import { Gutter } from '@payloadcms/ui'
import * as rsc from '@payloadcms/ui/rsc'
import { inspected, mayInspect, written, type InspectedSource, type Reckoning } from '../inspect'
import { settingsOf, type Words } from '../options'
import type { Label } from '../types'
import '../widgets.css'

/**
 * The admin's own page around a view, with its navigation. Payload 4 has it in @payloadcms/ui and 3 in
 * @payloadcms/next, which 4 no longer has it in: the view alone where neither has it.
 */
const templateOf = async (): Promise<React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>> => {
  // looked for among what there is, not read by name: webpack fails a production build on
  // `rsc.DefaultTemplate` where @payloadcms/ui/rsc has no such export, as in Payload 3
  const here = Object.entries(rsc).find(([name]) => name === 'DefaultTemplate')?.[1]
  if (here) return here as never
  try {
    // @ts-ignore: not there in Payload 4, which has the one above
    return (await import('@payloadcms/next/templates')).DefaultTemplate as never
  } catch {
    return ({ children }) => <>{children}</>
  }
}

// The page a developer reads what the plugin made of the config on, at /admin/widgets: every source with the names
// a widget picks from it, the ready-made widgets, the views and the settled options. Each name is written as it is
// typed, in a <code>, to be copied. What it lists is made in ../inspect, which reads no record.
//
// Payload hands a view of the project's own to anybody who asks for its path, signed in or not: who it is for is
// asked here, and anybody else is told there is no such page.

const HOW: Record<Reckoning['how'], string> = {
  counted: 'Counted by the database',
  database: 'Added up by the database',
  records: 'Read record by record',
  own: 'Worked out by a function of its own',
}

const Code = ({ children }: { children: React.ReactNode }) => <code className="widgets-inspector__code">{children}</code>

/** A value as it is written in the config. */
const Written = ({ value }: { value: unknown }) => <Code>{written(value)}</Code>

/** `key: value` for each, as they are written in the config. */
const Said = ({ of }: { of: [string, unknown][] }) => (
  <span className="widgets-inspector__said">
    {of.map(([key, value]) => <Code key={key}>{`${key}: ${written(value)}`}</Code>)}
  </span>
)

/** A table of names: the first column is what is typed, the rest what is said of it. */
const Names = ({ caption, heads, rows }: { caption?: string; heads: string[]; rows: { key: string; cells: React.ReactNode[] }[] }) => (
  <div className="widgets-inspector__scroll">
    <table className="widgets-inspector__table">
      {caption ? <caption>{caption}</caption> : null}
      <thead>
        <tr>{heads.map(head => <th key={head} scope="col">{head}</th>)}</tr>
      </thead>
      <tbody>
        {rows.map(row => (
          <tr key={row.key}>
            {row.cells.map((cell, index) => (index === 0 ? <th key={index} scope="row">{cell}</th> : <td key={index}>{cell}</td>))}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
)

const said = (t: Words['t'], label: Label | undefined) => (label ? t(label) : '')

const SourceSection = ({ source, t }: { source: InspectedSource; t: Words['t'] }) => {
  const plain = (caption: string, names: { name: string; label?: Label; filter?: string }[]) => (names.length ? (
    <Names
      caption={caption} heads={[t('Name'), t('Label')]}
      rows={names.map(({ name, label, filter }) => ({ key: name, cells: [<Code>{name}</Code>, <>{said(t, label)}{filter ? <> <Said of={[['filter', filter]]} /></> : null}</>] }))}
    />
  ) : null)
  return (
    <details className="widgets-inspector__source" open>
      <summary>
        <Code>{source.name}</Code>
        <span className="widgets-inspector__label">{said(t, source.label)}</span>
        <span className="widgets-inspector__badge" data-declared={source.declared ? '' : undefined}>{source.declared ? t('Declared') : t('Discovered')}</span>
      </summary>
      <p className="widgets-inspector__says">
        <span>{t('Collection')} <Code>{source.slug}</Code></span>
        <Said of={source.says} />
      </p>
      {plain(t('Filters'), source.filters)}
      <Names
        caption={t('Measures')} heads={[t('Name'), t('Label'), t('Format'), t('How it is read')]}
        rows={source.measures.map(({ name, label, format, filter, reckoning }) => ({
          key: name,
          cells: [
            <Code>{name}</Code>,
            <>{said(t, label)}{filter ? <> <Said of={[['filter', filter]]} /></> : null}</>,
            format === undefined ? null : <Written value={format} />,
            <>{t(HOW[reckoning.how])}{reckoning.why ? <span className="widgets-inspector__why">{t(reckoning.why.text, reckoning.why.vars)}</span> : null}</>,
          ],
        }))}
      />
      {plain(t('Lists'), source.lists)}
      {plain(t('Groups'), source.groups)}
      {plain(t('Columns'), source.columns)}
      {plain(t('Dates'), source.dates)}
      {plain(t('Scopes'), source.scopes)}
    </details>
  )
}

export const Inspector = async (props: AdminViewServerProps) => {
  const { initPageResult, params, searchParams } = props
  const { req, permissions, locale, visibleEntities } = initPageResult
  const settings = settingsOf(req.payload)
  if (!await mayInspect(settings, req, !!permissions?.canAccessAdmin)) notFound()
  const { t } = settings.words(req)
  const { options, sources, widgets, views } = inspected(req.payload, settings)
  const DefaultTemplate = await templateOf()
  return (
    <DefaultTemplate
      i18n={req.i18n} locale={locale} params={params} payload={req.payload} permissions={permissions} req={req}
      searchParams={searchParams} user={req.user ?? undefined}
      // copied, as Payload's own page does: React refuses the one of the request handed on as it is
      visibleEntities={{ collections: visibleEntities?.collections ?? [], globals: visibleEntities?.globals ?? [] }}
    >
      <Gutter className="widgets-inspector">
        <h1>{t('Widgets')}</h1>
        <p className="widgets-inspector__lead">{t('What the plugin made of the config. Every name is written as it is typed.')}</p>

        <section>
          <h2>{t('Options')}</h2>
          <ul className="widgets-inspector__options">
            {options.map(([key, value]) => <li key={key}><Code>{`${key}: ${written(value)}`}</Code></li>)}
          </ul>
        </section>

        <section>
          <h2>{t('Ready-made widgets')}</h2>
          {widgets.length ? (
            <Names
              heads={[t('Name'), t('Kind'), t('Source'), t('Label'), t('Width'), t('What it shows')]}
              rows={widgets.map(widget => ({
                key: widget.slug,
                cells: [
                  <Code>{widget.slug}</Code>,
                  <Code>{widget.kind}</Code>,
                  widget.source ? <Code>{widget.source}</Code> : null,
                  said(t, widget.label),
                  widget.width ? <Code>{widget.width}</Code> : null,
                  <Said of={widget.shows} />,
                ],
              }))}
            />
          ) : <p className="widgets-inspector__none">{t('None')}</p>}
        </section>

        <section>
          <h2>{t('Views')}</h2>
          {views.length ? (
            <Names
              heads={[t('Name'), t('Kind'), t('Label'), t('Component')]}
              rows={views.map(view => ({ key: view.name, cells: [<Code>{view.name}</Code>, <Code>{view.kind}</Code>, t(view.label), <Code>{view.Component}</Code>] }))}
            />
          ) : <p className="widgets-inspector__none">{t('None')}</p>}
        </section>

        <section>
          <h2>{t('Sources')}</h2>
          {sources.length
            ? sources.map(source => <SourceSection key={source.name} source={source} t={t} />)
            : <p className="widgets-inspector__none">{t('None')}</p>}
        </section>
      </Gutter>
    </DefaultTemplate>
  )
}
