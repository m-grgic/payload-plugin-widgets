# Charts

![The same chart as bars, as columns and as a line](https://raw.githubusercontent.com/m-grgic/payload-plugin-widgets/main/docs/charts.png)

```ts
chart('orders', { label: 'Revenue by month', measure: 'total', by: 'time', period: 'last12', as: 'columns' })
chart('orders', { label: 'Orders by status', by: 'status', period: 'year' })
```

| Option | | |
| --- | --- | --- |
| `measure` | as of a [figure](./configuration.md#figures), or several | What is drawn. How many there are where it is left out. Several are a series each: `['revenue', 'count']`. |
| `by` | `'time'` or a group | Over time, or split by a select, a checkbox or a relationship of the collection. A select gives the labels of its options, a relationship the titles of what it points at. |
| `every` | `'day' \| 'week' \| 'month'` | Over time, what a bar stands for. A week starts on the day `weekStartsOn` says. |
| `series` | a group | A series for each of what is in another field: every bar told apart by it. The five there is most of, and the rest as one more, "Other". |
| `currency` | `'USD'` | The currency a chart of money is drawn in: see [money](#money). |
| `as` | `'bars' \| 'columns' \| 'line' \| 'area' \| 'donut' \| 'share'` or a view of your own | Bars one to a row where it is left out. See [the ways it is drawn](#the-ways-it-is-drawn). |

It also takes what [every ready-made widget takes](./configuration.md#what-all-of-them-take): `filter`, `where`,
`period`, `date`, `from`, `to`, `access`, `overrideAccess`, `home`, `action` and `after`.

Over time, a chart is drawn by day up to two months and by month beyond, unless `every` says what a bar is. Split by a field, it draws the eight
there is most of, and the rest as "Other". Each bar leads to the records it is made of.

The titles of what a relationship points at are read as the person looking, even under `overrideAccess`. What
they may not open is named by its id.

## Several series

A chart tells apart either what is in a second field or several measures. Each is drawn in a colour of its own
and named above it with what it comes to:

![Columns stacked by status, and two measures as two lines](https://raw.githubusercontent.com/m-grgic/payload-plugin-widgets/main/docs/series.png)

```ts
chart('orders', { slug: 'revenue-by-status', label: 'Orders by month and status', measure: 'total', by: 'time', series: 'status', period: 'last12', as: 'columns' })
chart(orders, { label: 'Revenue and orders', filter: 'sold', measure: ['revenue', 'count'], by: 'time', period: 'last12', as: 'line' })
```

A chart takes `series` or several measures, not both, and it cannot be split by the same field twice
(`by: 'status', series: 'status'`). Each of these stops the config from being built.

What adds up is stacked: the series of a field, where the measure is a sum or a count. Anything else stands side
by side: an average of each, or measures of different kinds.

Series side by side that are read alike share one scale. Those that are not each get their own, so that euros and
a count can share a chart. The legend then says "Each series is drawn to its own scale", and the scale names no
amount. Other measures than the first are drawn for the first one's eight bars.

## Reading a chart

No script draws anything.

## Read again and downloaded

A chart and a list have two buttons in their head. One reads the tile again, and says on the pointer when it was
read. The other downloads what the tile shows as CSV: a chart's amounts as the numbers they are, a list's rows as
they are said. Nothing is asked of the server for it, so nobody downloads what they were not shown.

```ts
widgetsPlugin({ tools: { download: false } })   // or `tools: false` for neither
```

A tile of your own has them with `tools`: `<ChartTile … tools={{ at: new Date().toISOString() }} />`.

## The ways it is drawn

| `as` | What it draws | Where it cannot |
| --- | --- | --- |
| `'bars'` | A bar to a row, the longest the most. | |
| `'columns'` | Columns side by side; several series beside each other, or one on another with `stacked`. | |
| `'line'` | A line for each series. Up to five of its points are named under it. | |
| `'area'` | A line with what is under it filled; with `stacked`, each series stands on the one before. | |
| `'donut'` | A ring of what each is of the whole, with its share in percent beside it. | Several series, or anything below nought: bars. |
| `'share'` | Columns that all come to a hundred percent, each series its part. | One series, or anything below nought: columns. |

The ring is `--widgets-donut-size` across, 120px where nothing says.

- A column or a point says what it comes to on the pointer and on focus, in a tooltip.
- A scale beside the columns or the line says what the top comes to, and where nought is when anything goes below
  it.
- Every column and point that leads somewhere is a link, named with its label and amount.
- A screen reader is given a table of the figures.

## Colours

The series are `--widgets-series-1` to `--widgets-series-8`, in order. A ninth series is drawn as the first again.
Where they are not set, the plugin has eight colours of its own, one set for the light theme and one for the dark,
told apart with the common kinds of colour blindness. See [theming](./theming.md#series-colours).

## Money

A chart of money is drawn in one currency: the one it is given as `currency`, else the one the plugin was given,
and where no record is in that, the one most of them are in. What is in another is not added: the tile says what
it comes to in each (of several measures, how many records it is). A figure of money says each currency's total.

```ts
chart(invoices, { measure: 'total', by: 'time', currency: 'USD' })
```
