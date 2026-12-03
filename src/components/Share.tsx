'use client'

import React, { useState } from 'react'
import { useRouter } from 'next/navigation.js'

/**
 * Under a widget somebody set up: a button that hands it to the others, or takes it back. It asks Payload for a
 * record of the shared widgets to be made, or for the one there is to be deleted, as whoever presses it; who may
 * is for the collection to say.
 */
export const Share = ({ api, slug, id, body, words }: {
  api: string
  /** The collection the shared ones are records of. */
  slug: string
  /** The one it is shared as: it is then taken back. */
  id?: number | string
  /** What it is shared as, where it is not yet. */
  body?: { label: string; kind: string; data: Record<string, unknown> }
  words: { share: string; stop: string; failed: string }
}) => {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const taken = id !== undefined

  return (
    <span className="widgets-share">
      <button
        type="button" className="widgets-share__button" disabled={busy} aria-busy={busy || undefined}
        onClick={async () => {
          setBusy(true)
          setFailed(false)
          try {
            const answer = await fetch(`${api}/${slug}${taken ? `/${encodeURIComponent(String(id))}` : ''}`, {
              method: taken ? 'DELETE' : 'POST',
              credentials: 'include',
              ...(taken ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
            })
            if (!answer.ok) throw new Error(String(answer.status))
            router.refresh()
          } catch {
            setFailed(true)
          } finally {
            setBusy(false)
          }
        }}
      >
        {taken ? words.stop : words.share}
      </button>
      <span role="status" className="widgets-share__said">{failed ? words.failed : ''}</span>
    </span>
  )
}
