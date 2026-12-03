// What is drawn on the server: the three kinds for any page, the tiles they are made of, and what Payload draws
// for a dashboard widget. The import map finds the last by this entry.

export * from '../components/index'
export { ChartWidget, FigureWidget, ReadyWidget, RecordsWidget, SharedWidget } from '../components/Widgets'
// the page that lists what the plugin made of the config: a view of the admin, found the same way
export { Inspector } from '../components/Inspector'
