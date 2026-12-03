'use client'

import React, { useEffect, useMemo, useRef, useState } from 'react'
import { reduceFieldsToValues } from 'payload/shared'
import { useAllFormFields, useForm, useServerFunctions, useTranslation } from '@payloadcms/ui'
import type { Preset } from '../presets'
import '../widgets.css'

// What the drawer of a widget somebody sets up has besides its fields: ready choices that fill them in one press,
// and the widget as it would be drawn with what the fields hold now. And what opens that drawer as soon as such a
// widget is put on the dashboard.

type Said = string | Record<string, string>

/** What is in several languages, in the one the admin is in. */
const say = (label: Said | undefined, language: string): string =>
  (typeof label === 'string' ? label : label ? label[language] ?? label.en ?? Object.values(label)[0] ?? '' : '')

/** How long the fields are left alone before the widget is drawn again. */
const SETTLED = 450

/**
 * The ready choices of the source that is chosen, each a button that sets the fields to what it stands for. Nothing
 * before a source is chosen, or where it has none. What it is handed is made in ../presets, of what the sources have.
 */
export const Presets: React.FC<{ presets?: Record<string, Preset[]>; heading?: Said }> = ({ presets = {}, heading }) => {
  const [fields, dispatch] = useAllFormFields()
  const { setModified } = useForm()
  const { i18n } = useTranslation()
  const source = fields?.source?.value
  const offered = typeof source === 'string' && Object.hasOwn(presets, source) ? presets[source] : []
  if (!offered.length) return null

  const holds = (preset: Preset) => Object.entries(preset.values).every(([path, value]) => {
    const kept = fields?.[path]?.value
    return (kept ?? null) === (value ?? null) || (Array.isArray(kept) && kept.length === 0 && value === null)
  })

  return (
    <div className="widgets-presets" role="group" aria-label={say(heading, i18n.language)}>
      <span className="widgets-presets__heading">{say(heading, i18n.language)}</span>
      {offered.map((preset, index) => (
        <button
          key={index} type="button" className="widgets-presets__one" aria-pressed={holds(preset)}
          onClick={() => {
            for (const [path, value] of Object.entries(preset.values)) dispatch({ type: 'UPDATE', path, value })
            setModified(true)
          }}
        >
          {preset.label.map(part => say(part, i18n.language)).filter(Boolean).join(' · ')}
        </button>
      ))}
    </div>
  )
}

/**
 * The widget as the fields have it now, drawn by the server as the dashboard has it drawn: by Payload's own
 * `render-widget`, as whoever is signed in and under the same rules as a widget that was saved. It is drawn again a
 * moment after the fields were last changed, and cannot be pressed: it is a picture of what there will be.
 */
export const Preview: React.FC<{ widget?: string; words?: { heading?: Said; empty?: Said; failed?: Said } }> = ({ widget, words = {} }) => {
  const [fields] = useAllFormFields()
  const { serverFunction } = useServerFunctions()
  const { i18n } = useTranslation()
  const [drawn, setDrawn] = useState<React.ReactNode>(null)
  const [state, setState] = useState<'idle' | 'busy' | 'failed'>('idle')
  const asked = useRef(0)

  // what the fields hold, as it would be saved; the same text for as long as nothing changed
  const kept = useMemo(() => {
    const { relatedCollection: _related, ...data } = reduceFieldsToValues(fields ?? {}, true) as Record<string, unknown>
    return JSON.stringify(data)
  }, [fields])
  const chosen = typeof fields?.source?.value === 'string' && fields.source.value !== ''

  useEffect(() => {
    if (!widget || !chosen) {
      asked.current += 1
      setDrawn(null)
      setState('idle')
      return
    }
    const mine = (asked.current += 1)
    setState('busy')
    const later = setTimeout(async () => {
      try {
        const answer = await serverFunction({ name: 'render-widget', args: { widgetSlug: widget, widgetData: JSON.parse(kept) } }) as { component?: React.ReactNode }
        if (mine !== asked.current) return
        setDrawn(answer?.component ?? null)
        setState('idle')
      } catch {
        if (mine === asked.current) setState('failed')
      }
    }, SETTLED)
    return () => clearTimeout(later)
  }, [widget, chosen, kept, serverFunction])

  const language = i18n.language
  return (
    <section className="widgets-preview" data-widget={widget} aria-label={say(words.heading, language)}>
      <span className="widgets-preview__heading">{say(words.heading, language)}</span>
      {state === 'failed'
        ? <p className="widgets-preview__note" role="status">{say(words.failed, language)}</p>
        : drawn
          ? <div className="widgets-preview__tile" inert aria-busy={state === 'busy' || undefined}>{drawn}</div>
          : <p className="widgets-preview__note" aria-busy={state === 'busy' || undefined}>{chosen ? '…' : say(words.empty, language)}</p>}
    </section>
  )
}

/** The pencils that were pressed for somebody already: each once, whatever is drawn again under it. */
const pressed = new WeakSet<Element>()

/**
 * Drawn in a widget that is not set up yet. Where it comes to be while the dashboard is being edited, which is when
 * it was just added, it presses the pencil Payload puts over the widget, so the settings open without being looked
 * for. Payload has no other way to its drawer: where the pencil is not found, as on a dashboard that is not being
 * edited or in a Payload that calls it something else, nothing is done and the widget says what to press.
 */
export const OpenOnAdd = () => {
  const here = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const pencil = here.current?.closest('.widget-wrapper')?.querySelector('button.widget-wrapper__edit-btn')
    if (!(pencil instanceof HTMLButtonElement) || pressed.has(pencil)) return
    pressed.add(pencil)
    pencil.click()
  }, [])
  return <span ref={here} hidden />
}
