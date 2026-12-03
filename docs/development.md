# Working on the plugin

Setting up, the demo, the checks and the conventions are in [CONTRIBUTING](../CONTRIBUTING.md). This page adds
what it leaves out.

## The demo

[`dev/`](../dev) is a small shop in a stock Payload admin, with made-up data. Every screenshot in these pages is
taken of it. It reads the plugin from its source, so it is also where to work on it:

```sh
git clone https://github.com/m-grgic/payload-plugin-widgets.git
cd payload-plugin-widgets
pnpm install
DATABASE_URI=postgres://postgres:postgres@127.0.0.1:5432/widgets_demo pnpm dev
```

See [`dev/README.md`](../dev/README.md).

## The inspector

`/admin/widgets` lists what the plugin made of the config, so that no name has to be guessed. Every name is
written as it is typed, and a click picks all of it up:

- the options as they were settled: `timeZone`, `weekStartsOn`, `currency`, `sums`, `cache`, `limits`, `tools`,
  `layout.range` and `userWidgets` (with whether widgets are shared, never by whom);
- the ready-made widgets, each with its slug, its kind, its source, its width and what it shows, and the `views`;
- every source, declared or discovered, with its collection, its `date` and `aliases`, its `columns`, and the names of its
  filters, measures, lists, groups, dates and scopes.

A measure also says how it is read: counted or added up by the database, or read record by record, with why
(`sums: 'records'`, drafts, a database that is not Postgres, a hook on what is read, a field the database does
not hold as it is shown). That is said of the measure by itself. A chart that splits it by a field the database
does not hold reads the records all the same.

It tells names and labels, never a record. A widget's `where` is shown as `{ … }`.

The page is there while developing, and not in production unless `inspector` asks for it:

```ts
widgetsPlugin({ inspector: true })                                      // whoever may use the admin
widgetsPlugin({ inspector: ({ req }) => req.user?.role === 'admin' })   // whoever the access lets
widgetsPlugin({ inspector: false })                                     // never
```

Anybody else is told there is no such page. Its component is `payload-plugin-widgets/rsc#Inspector`, so the
import map is written again once after upgrading: `payload generate:importmap`. A view of your own under
`admin.components.views.widgets` is kept in its place.

## What the database test compares

`test/database.test.ts` compares what the database adds up with what the records come to, for the same widgets.
It runs where `DATABASE_URI` names a Postgres that may be emptied, as it does in CI.

## Releasing

A release is a tag. A tag `v1.2.3` on a commit whose `package.json` says `1.2.3` is checked, built and published
by `.github/workflows/release.yml`. npm trusts that workflow as the package's publisher, so no token is kept
anywhere. The workflow also makes a GitHub Release from the `## 1.2.3` section of the changelog.

By hand, it is `pnpm pack` and `npm publish` of the tarball. pnpm points the package's entries at `dist`
(`publishConfig`), and npm sends the README along.
