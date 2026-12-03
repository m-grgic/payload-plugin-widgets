# User widgets and access

- [Setting a widget up on the dashboard](#setting-a-widget-up-on-the-dashboard)
- [Which widgets the drawer offers](#which-widgets-the-drawer-offers)
- [Who sees what](#who-sees-what)
- [A total of what somebody may not open](#a-total-of-what-somebody-may-not-open)
- [Settings of a widget read with the server's access](#settings-of-a-widget-read-with-the-servers-access)

## Setting a widget up on the dashboard

![Setting a figure up in its drawer](https://raw.githubusercontent.com/m-grgic/payload-plugin-widgets/main/docs/setup.gif)

Open the dashboard and choose **Edit Dashboard** from the menu beside its name. Then add a "Figure", a "List" or a
"Chart". Its drawer opens as it is added; the pencil on a widget opens it again.

The drawer starts with the widget as it stands. Under **Collection**, once one is chosen, are a few ready choices
to **start from**: one press fills the fields, and any of them can be changed afterwards.

| In the drawer | What it is |
| --- | --- |
| Preview | The widget drawn from what the fields hold now, a moment after they were last changed. It is drawn by the server exactly as the dashboard draws it: as whoever is signed in, with their access and under `userWidgets`, so it shows nothing a saved widget would not. It cannot be pressed. A figure's stays in sight while the fields are gone through. |
| Start from | Up to six presets of the chosen source, made of what it has. A figure: how many this month, each of its first two measures of a number this month (both against the month before), how many in all, and how many of each of its first two filters. A list: each of its lists (or the latest), and each of its first two filters. A chart: how many and its first measure over the last 12 months, each by what the source can be split by, and the count over the last 12 months with a series for each. |

A preset sets every field it has a say in (the filter, the measure, the period and so on), and leaves the title and
the conditions as they are. There is nothing to configure: declare a filter, a measure or a group on a
[source](./sources-and-measures.md) and it is among the presets.

The drawer is opened by pressing the pencil Payload puts over a widget, which is the only way to it that Payload
3.90 has. Should a later Payload name that button otherwise, a widget that was just added says to press the pencil,
as it did before.

Anybody signed in can add these to their own dashboard and say what each shows. What they pick from is what they
may read: a source that is not for them is not offered.

<img src="https://raw.githubusercontent.com/m-grgic/payload-plugin-widgets/main/docs/drawer.png" alt="The drawer of a figure" width="520">

The settings are under three headings. A list has no "When".

| In the drawer | For | What it says |
| --- | --- | --- |
| **What is counted** | | |
| Collection | all | The source: a collection, or one the project declared. |
| List | list | One of the source's lists, where it has more than one. |
| Filter | all | One of the source's filters, where it declares any. |
| Conditions | all | Payload's own filter builder, over the collection's fields. On top of "Filter". |
| Measure | figure, chart | The measure. Empty is how many there are. |
| Calculation | figure, chart | Added up, the average, the lowest or the highest: for a measure that is a number field. |
| Group by | chart | Time, or one of the source's groups. |
| Series | chart | Another of the source's groups to tell every bar apart by. |
| **When** | | |
| Period | figure, chart | Any time, the dashboard's period (what is chosen above the dashboard, with `layout.range`), today, before today, from today on, this week, this month, this quarter, this year, last month, last year, the last 7, 30 or 90 days, the last 12 months, or between two dates. |
| Date field | figure, chart | Which date the period goes by, where the source has more than one. |
| From, Until | figure, chart | The two dates of "Between two dates". Either may be left open. |
| Compared with | figure | The period before, or the year before: the same days a year earlier. Only offered for a period that has a beginning. |
| Interval | chart | What a bar stands for over time: a day, a week or a month. Empty is a day up to two months, a month beyond. Only offered for a chart over time. |
| **How it looks** | | |
| Display | all | A number, progress or a sparkline; bars, columns, a line, an area, a donut or shares of the whole; and any view the project added. |
| Goal | figure | What the figure is set against. Progress is refused without one. |
| Needs attention at, Urgent at, Counting | figure | The numbers at which the figure is marked as needing attention and as urgent, and whether that is from them up ("That much or more") or from them down ("That much or less"). Either may be left empty. |
| Subtitle | figure | What the note says, in place of the usual. |
| Table columns | list | Fields of the collection. With any, the list is a table of them; empty, it is the list as it is. |
| Sort by, Order | list | The column a table is sorted by, and which way. Empty is the latest first. |
| Rows | list | How many rows: 6 unless it says otherwise, 20 at most. |
| Title | all | What the tile is called. Empty, it is named after what it shows ("Orders · Sold · Revenue"). |

A click on a figure or on a bar leads to the collection's list view, filtered to exactly the records it counted.

Payload keeps each person's layout as their own preference. The ready-made widgets are what a dashboard starts with
and what "Reset Layout" goes back to. Somebody who has rearranged theirs keeps it after `widgets` changes, until
they reset it.

What is wrong with a widget somebody set up themselves is said on its tile, in the names the admin shows them, in
production as well. This happens, for example, after the config changed under it.

## Which widgets the drawer offers

By default everybody signed in may set up all three, of any source that is for them. `userWidgets` narrows that:

```ts
widgetsPlugin({
  userWidgets: {
    kinds: ['figure', 'chart'],                                   // no lists
    sources: ['orders', 'tasks'],                                 // by the name a source is given, or its collection
    access: ({ req }) => Boolean(req.user?.roles?.includes('admin')),
  },
})

widgetsPlugin({ userWidgets: false })                             // none; the ready-made ones stay
```

| | |
| --- | --- |
| `kinds` | Which of `'figure'`, `'list'` and `'chart'` are offered. All three where it is left out. |
| `sources` | Which sources they may be of. Any where it is left out. |
| `access` | Who may have them: a Payload `Access`, so one a collection already has can be given as it is. A `Where` it answers with counts as a yes. One that throws is a no. |
| `share` | Who may share one with the others: see [below](#sharing-a-widget). Nobody where it is left out. |

`kinds` and `sources` narrow what the drawer offers. All three are asked again on every request, `access` once a
request. A widget set up before something was taken away says "Not available to this account", and shows nothing
of it.

## Sharing a widget

A widget somebody set up is on their dashboard alone. With `share`, those it names can hand one to the others:

```ts
widgetsPlugin({
  userWidgets: {
    share: ({ req }) => req.user?.role === 'admin',
  },
})

// not with everybody
userWidgets: {
  share: {
    access: ({ req }) => req.user?.role === 'admin',
    with: ({ req }) => req.user?.role !== 'guest',
  },
}
```

| | |
| --- | --- |
| `access` | Who may share a widget and take one back: a Payload `Access`. `share` given a function is this. |
| `with` | Who has the shared ones. Everybody signed in where it is left out. A `Where` it answers with is held against the shared widgets. |

Nobody shares where `share` is left out, and nothing is added. With it the plugin adds a collection,
`widgets-shared`: a database with a schema, Postgres or SQLite, needs a migration for it, and the generated types
are to be made again.

Whoever may share has "Share with everyone" under each widget they set up, outside editing the dashboard. It keeps
the widget as it is set at that moment. A widget changed afterwards is not the shared one any more: take the
shared one back and share again. "Stop sharing" is under a widget that is shared as it stands, and under the shared
one itself, for whoever may share. The shared widgets are also a collection of the admin, where one can be renamed or
deleted.

A shared widget reaches the others in two ways:

- It is on the dashboard somebody starts with, after the ready-made ones, and comes back with "Reset layout". As
  many as 24 are, the oldest first.
- Somebody who has arranged their dashboard already keeps it as it is. They add a "Shared widget" in the drawer and
  choose which.

A project with a `defaultLayout` of its own in `admin.dashboard` has only the second.

It is read for whoever looks, never for whoever shared it: with their access to the collection, and under
`kinds`, `sources` and `access` as a widget of their own would be. What is kept of it is what the drawer kept, and is
believed no more than that. One that is taken back says "This widget is no longer shared" where it still stands.

## Who sees what

Every read is made as the signed-in user (`overrideAccess: false`, with their request and its locale), so
**Payload's access control always applies**: a figure counts only what that person may read.

On top of it, `access` on a source or a widget says who it is *for*: who is offered it, and who starts with it. It
is Payload's own `Access`, written and typed like the one on a collection, and handed `{ req }`:

```ts
import type { Access } from 'payload'

const admins: Access = ({ req }) => Boolean(req.user?.roles?.includes('admin'))
const theirOwn: Access = ({ req }) => ({ assignee: { equals: req.user?.id } })

source('orders', { access: admins })                                 // nobody else is offered it
figure('tasks', { label: 'My tasks', access: theirOwn })  // everybody's is their own
<Figure req={req} source="orders" measure="total" access={admins} />
await readFigure(req, 'orders', { measure: 'total', access: admins })
```

- `true` is everybody the collection lets read, `false` nobody. A `Where` in place of `true` leaves the widget only
  those records, and the list it leads to shows the same ones.
- A source without one is for whoever the collection lets read it. A widget without one is for whoever its source
  is for; one with its own is asked both.
- It only ever narrows. What the collection refuses, no `access` here brings back.
- An access that fails lets nobody in.
- A widget somebody may not see says "Not available to this account" in place of its figure, or nothing where it
  is `quiet`.
- `home` is asked the same way, for who starts with a widget: `home: admins`, or `home: false` for nobody.
- What a collection lets somebody read is asked once a request, however many widgets read it.

In the drawer a source is offered to whoever its `access` lets in. One that answers with a promise is offered to
everybody and refused when it is read, as the field that offers it cannot wait.

## A total of what somebody may not open

A figure or a chart can say more than its reader may read: revenue for a team that cannot open the orders. As in
the local API, that is `overrideAccess`, and as there, who then sees it is yours to say:

```ts
figure('orders', {
  slug: 'revenue',
  label: 'Revenue this month', measure: 'total', period: 'month',
  overrideAccess: true,
  access: ({ req }) => Boolean(req.user?.roles?.some(role => role === 'admin' || role === 'sales')),
})

<Chart req={req} source="orders" measure="total" by="time" overrideAccess access={staff} />
await readFigure(req, 'orders', { measure: 'total', overrideAccess: true, access: staff })
```

- The collection's own access is not asked, and every read behind it is made with the server's access. That
  includes a custom measure's reads, which find `overrideAccess: true` in `context.as`.
- It has to come with an `access`, on the widget or on its source. A ready-made widget without one stops the
  config from being built. Somebody still has to be signed in.
- A filter returned by that `access` still narrows what is counted.
- The tile leads to the list behind it only for those the collection lets read. For everybody else it is not a
  link, and neither are the bars of a chart.
- The titles a chart's bars are named with are still read as the person looking.
- Only figures and charts take it, and only where a developer writes them. A list does not, since its rows are
  records, and nothing set up in the drawer does.

What it shows is still data. A chart by customer names the customers, and a figure filtered narrowly enough is one
record's number.

## Settings of a widget read with the server's access

A ready-made figure can have settings of its own (`fields`), with what they start as (`data`), which a measure or a
filter reads from `context.data`. Whoever has the widget on their dashboard can save any value for those
settings, not only the ones the drawer offers.

For a widget with `overrideAccess`, that value would be read with the server's access. So only the settings named
in `trusted` reach `context.data` as they were saved. Every other setting stays what `data` starts it as, and with
no `trusted`, none are taken.

```ts
figure('orders', {
  slug: 'team-revenue',
  label: 'Revenue of the team', measure: 'total', overrideAccess: true, access: staff,
  fields: [{ name: 'team', type: 'select', options: ['north', 'south'] }],
  data: { team: 'north' },
  trusted: ['team'],
})
```

Only trust a setting whose every value is safe to show to everybody the widget is for. A measure that reads one
should still check the value it is given. A widget without `overrideAccess` is handed what was saved, whole: it
reads as the person, so a setting cannot show them more than they may read.
