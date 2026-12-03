import assert from 'node:assert/strict'
import * as nodeModule from 'node:module'
import { test } from 'node:test'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

// How a chart is drawn each of the ways there are, as the markup a stylesheet finds.

// the tiles come with a stylesheet node cannot load: it is read as nothing
const styled = typeof nodeModule.registerHooks === 'function'
if (styled) nodeModule.registerHooks({ load: (url, context, next) => (url.endsWith('.css') ? { format: 'module', source: '', shortCircuit: true } : next(url, context)) })

const bars = [{ label: 'Jan', amount: 30, shown: '30' }, { label: 'Feb', amount: 10, shown: '10' }, { label: 'Mar', amount: 60, shown: '60' }]
const series = [
  { key: 'a', label: 'A', total: '40', bars: [{ label: 'Jan', amount: 10, shown: '10' }, { label: 'Feb', amount: 5, shown: '5' }, { label: 'Mar', amount: 25, shown: '25' }] },
  { key: 'b', label: 'B', total: '60', bars: [{ label: 'Jan', amount: 20, shown: '20' }, { label: 'Feb', amount: 5, shown: '5' }, { label: 'Mar', amount: 35, shown: '35' }] },
]

test('what a tile shows is downloaded as a spreadsheet reads it, and nothing in it is worked out as a formula', { skip: !styled && 'needs module.registerHooks (Node 22.15)' }, async () => {
  const { csvOf } = await import('../src/components/Tools')
  assert.equal(csvOf([['', 'Sold'], ['Jan, "early"', 30], ['=SUM(A1)', -4]]), '\uFEFF,Sold\r\n"Jan, ""early""",30\r\n\'=SUM(A1),-4\r\n')
})

test('a chart is drawn as a donut, as shares and as an area, and the nearest way where it cannot be', { skip: !styled && 'needs module.registerHooks (Node 22.15)' }, async () => {
  const { ChartTile } = await import('../src/components/Tiles')
  const drawn = (props: Record<string, unknown>) => renderToStaticMarkup(React.createElement(ChartTile, { label: 'Sold', note: '', empty: 'None', bars, ...props } as never))

  // a ring of what each is of the whole, and its share said beside it
  const donut = drawn({ as: 'donut' })
  assert.match(donut, /data-view="donut"/)
  assert.match(donut, /stroke-dasharray="30.000 70.000"/)
  assert.match(donut, />60%</)
  // several series are no parts of one whole
  assert.match(drawn({ as: 'donut', series, stacked: true }), /data-view="bars"/)

  // each series as its part of the bar, out of a hundred
  const share = drawn({ as: 'share', series, stacked: true })
  assert.match(share, /data-view="share"/)
  assert.match(share, /100%<\/span>/)
  assert.match(share, /height:50%/)
  // of one series there are no shares
  assert.match(drawn({ as: 'share' }), /data-view="columns"/)

  // an area under each line, standing on the one before where they add up: the second starts where the first ends
  const area = drawn({ as: 'area', series, stacked: true })
  const [first, second] = area.match(/<polygon[^>]*>/g) ?? []
  assert.ok(first && second)
  const top = /points="0,([\d.]+) /.exec(first)?.[1]
  assert.ok(top && second.endsWith(`0,${top}">`), `${first}\n${second}`)

  // a line names as many of its points as there is room for, the first and the last among them
  const months = Array.from({ length: 12 }, (_, index) => ({ label: `m${index}`, amount: index, shown: String(index) }))
  const named = /widgets-line__labels[^>]*>(.*?)<\/span><\/span>/.exec(drawn({ as: 'line', bars: months }))?.[1] ?? ''
  assert.deepEqual(named.match(/m\d+/g), ['m0', 'm3', 'm6', 'm8', 'm11'])
})
