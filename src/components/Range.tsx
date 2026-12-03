'use client'

import React, { useEffect, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation.js'
import { RANGE, rangeAs, rangeIn, type Range as Chosen, type RangePeriod } from '../range'

export interface RangeProps {
  /** The periods to choose from, each as it is called in the language of whoever looks. */
  options: { label: string; value: string }[]
  words: { label: string; from: string; to: string }
}

/**
 * The period of the whole dashboard: a choice above it that every figure and chart without a period of its own is
 * read for. It is kept in a cookie, so it is the same after the page is loaded again, and for this browser only.
 */
export const Range = ({ options, words }: RangeProps) => {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [chosen, setChosen] = useState<Chosen>({ period: 'all' })
  useEffect(() => setChosen(rangeIn(document.cookie) ?? { period: 'all' }), [])

  const choose = (next: Chosen) => {
    setChosen(next)
    document.cookie = `${RANGE}=${encodeURIComponent(rangeAs(next))}; path=/; max-age=31536000; samesite=lax`
    start(() => router.refresh())
  }
  const day = (key: 'from' | 'to') => (
    <label className="widgets-range__day">
      <span>{words[key]}</span>
      <input type="date" value={chosen[key] ?? ''} max={key === 'from' ? chosen.to : undefined} min={key === 'to' ? chosen.from : undefined} onChange={event => choose({ ...chosen, [key]: event.target.value || undefined })} />
    </label>
  )
  return (
    <div className="widgets-range" data-widgets-range={chosen.period} aria-busy={pending || undefined}>
      <label className="widgets-range__period">
        <span>{words.label}</span>
        <select value={chosen.period} onChange={event => choose({ ...chosen, period: event.target.value as RangePeriod })}>
          {options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      </label>
      {chosen.period === 'custom' ? <>{day('from')}{day('to')}</> : null}
    </div>
  )
}
