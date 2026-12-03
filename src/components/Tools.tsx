'use client'

import React, { useEffect, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation.js'

/** What the two buttons say, and what stands before the time it was read at: in the language of whoever looks. */
export interface ToolWords { refresh?: string; download?: string; read?: string }

/** A cell that a spreadsheet would work out as a formula is kept as the text it is. */
const cell = (value: string | number) => {
  if (typeof value === 'number') return String(value)
  const text = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

/** As a spreadsheet reads it: a row to a line, and a mark at the start that says the letters are UTF-8. */
export const csvOf = (rows: (string | number)[][]) => `﻿${rows.map(row => row.map(cell).join(',')).join('\r\n')}\r\n`

/**
 * What a tile can be asked for besides what it shows: to be read again, and to hand what it shows to a spreadsheet.
 * The first says when it was read, on the pointer. Both are drawn in the head of the tile, and found by the
 * keyboard like any button.
 */
export const Tools = ({ file, rows, at, refresh = true, words }: {
  /** What the file is called, without its ending. */
  file: string
  /** What is downloaded, the names of its columns first; no button without it. */
  rows?: (string | number)[][]
  /** When it was read, as `Date#toISOString` has it. */
  at?: string
  refresh?: boolean
  words?: ToolWords
}) => {
  const router = useRouter()
  const [reading, start] = useTransition()
  // said in the browser's own hours, which the server does not know
  const [time, setTime] = useState('')
  useEffect(() => setTime(at ? new Date(at).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }) : ''), [at])
  const again = words?.refresh ?? 'Refresh'
  const down = words?.download ?? 'Download as CSV'

  return (
    <span className="widgets-tools">
      {refresh ? (
        <button type="button" className="widgets-tools__item" aria-label={again} aria-busy={reading || undefined} title={time ? `${again} · ${words?.read ?? 'Read at'} ${time}` : again} onClick={() => start(() => router.refresh())}>
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M13.5 8a5.5 5.5 0 1 1-1.6-3.9M13.5 2.5v3h-3" /></svg>
        </button>
      ) : null}
      {rows?.length ? (
        <button
          type="button" className="widgets-tools__item" aria-label={down} title={down}
          onClick={() => {
            const link = document.createElement('a')
            link.href = URL.createObjectURL(new Blob([csvOf(rows)], { type: 'text/csv;charset=utf-8' }))
            link.download = `${file}.csv`
            link.click()
            URL.revokeObjectURL(link.href)
          }}
        >
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2v8.5M4.5 7.5 8 11l3.5-3.5M2.5 13.5h11" /></svg>
        </button>
      ) : null}
    </span>
  )
}
