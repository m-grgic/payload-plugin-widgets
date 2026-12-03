// Everything the widgets say, in the English it is written in: what a project translates to have them speak another
// of the admin's languages. `{name}` and the like are filled in afterwards and stay as they are.
//
//   widgetsPlugin({ i18n: {
//     translations: { de: { 'Today': 'Heute', 'by {what}': 'nach {what}' } },
//     plurals: { de: { record: { one: 'Eintrag', other: 'Einträge' } } },
//   } })
//
// What a project writes itself (the label of a source, of a measure, of a widget) is said the same way, so it goes
// in the same dictionary. Nothing here may import a component: this is read by the Payload config.

export const STRINGS = [
  // what a widget is, before it is set up
  'Widget', 'Figure', 'List', 'Chart',
  'Choose what it shows: the pencil on the widget while editing the dashboard',
  // in its settings: the ready choices of a source, and the widget as the fields have it
  'Start from', 'Preview', 'Choose a collection to see it here',
  // its settings, in three parts
  'What is counted', 'When', 'How it looks',
  'Title', 'Leave empty to have it named after what it shows.',
  'Collection', 'Filter', 'Leave empty for all of them.', 'Conditions',
  'Measure', 'Leave empty for how many there are.',
  'Calculation', 'Added up', 'On average', 'The lowest', 'The highest',
  'Group by', 'Over time',
  'Interval', 'Day', 'Week', 'Month', 'Only over time. Leave empty for a day up to two months, a month beyond.',
  'Display', 'A number', 'Progress towards a goal', 'A number over a line', 'Rows', 'Bars', 'Columns', 'A line', 'An area', 'A donut', 'Shares of the whole',
  'Refresh', 'Download as CSV', 'Read at',
  'Shared widget', 'Shared widgets', 'Settings', 'Shared by', 'Share with everyone', 'Stop sharing', 'This widget is no longer shared', 'That did not work',
  'Table columns', 'Leave empty for the list as it is. With any, it is a table of these fields.', 'Sort by', 'Leave empty for the latest first.', 'Order', 'Ascending', 'Descending',
  'Compared with', 'The period before', 'The year before', 'Leave empty for no comparison.', 'Goal', 'What it is set against. Leave empty for none.',
  'Subtitle', 'Leave empty for the usual one. It can use {value}, {note}, {previous}, {change}, {goal}, {percent} and {left}.',
  'Period', 'Date field', 'Leave empty for the usual date.',
  'From', 'Leave empty for no beginning.', 'Until', 'Leave empty for until now.',
  // periods
  'Series', 'Leave empty for one.',
  'Any time', 'The dashboard\'s period', 'Today', 'Before today', 'From today on', 'This week', 'This month', 'This quarter', 'This year', 'Last month', 'Last year',
  'The last 7 days', 'The last 30 days', 'The last 90 days', 'The last 12 months', 'Between two dates',
  // what a collection has without declaring it
  'How many', 'Average {what}', 'Lowest {what}', 'Highest {what}', 'Created', 'Updated', 'The latest', 'Nothing here yet',
  // on a tile
  '+ New', 'Add', 'Added', 'That could not be added.', 'Nothing recorded yet', 'Nothing to show yet',
  '{count} in all', '{count} in another currency left out', '{amounts} in other currencies not drawn', 'Only the first {count} are counted',
  '{change} on the period before', 'Nothing in the period before', '{change} on the year before', 'Nothing in the year before', '{percent} of {goal}', 'by {what}', 'Yes', 'No', 'None', 'Other',
  'Each series is drawn to its own scale',
  // a tile's tone, said to whoever does not see its colour
  'Needs attention', 'Urgent',
  'Needs attention at', 'Urgent at', 'Leave empty for never.', 'Counting', 'That much or more', 'That much or less',
  'A tone is `warn` or `bad`, each with the number it turns at: `{ above: 10 }` or `{ below: 10 }`',
  // what cannot be shown
  'Not available to this account', 'This could not be read', 'This widget could not be read',
  // what is set up wrong
  'There is no source called "{name}"',
  '{source} has no filter called "{name}"',
  '{source} has no measure called "{name}"',
  '{source} has no measure called "{name}" that can be drawn',
  '{source} has no number called "{name}"',
  'A measure said in place is the sum, avg, min or max of a number',
  'A formula is a number, a number field, or one of add, subtract, multiply, divide, first and when',
  'A formula reads the rows of one array, not of "{name}" and of "{other}"',
  '{source} has no list called "{name}"',
  '{source} has no list to show',
  '{source} cannot be split by "{name}"',
  '{source} cannot be narrowed to a "{name}"',
  '{source} has no field called "{name}"',
  '"{name}" is not a way to compare {field}',
  '{field} has no choice called "{name}": it is one of {choices}',
  '"{name}" of {source} is not a date',
  '"{name}" of {source} is in the rows of an array: a period goes by a date of the record itself',
  'A {kind} cannot be drawn as "{name}"',
  '"{name}" is not in the import map: run `payload generate:importmap`, and see that the path is from the root of the project',
  'A list is read as whoever looks at it: only a figure or a chart takes overrideAccess',
  'What is read with overrideAccess has to say who it is for: give it or its source an access',
  'A chart tells apart its measures or what is in a field, not both', 'A chart cannot be split by "{name}" twice',
  'Progress is towards a goal: give it one',
  'There is nothing before this to compare it with: give it a period that has a beginning',
  '"{name}" of {source} gives no number to compare or to set against a goal',
  '"{name}" of {source} is not a number',
  '{field} is a date: "{name}" is neither a date (YYYY-MM-DD) nor a moment such as "today" or "startOfMonth-1m"',
  'In the formula, at "{at}": {way} takes two parts, not {count}',
  'In the formula, at "{at}": {way} takes at least one part',
  'In the formula, at "{at}": when takes what a record has to have, and a then',
  'In the formula, at "{at}": a part is a number, a number field, or one of add, subtract, multiply, divide, first and when',
  'There are two widgets called "{name}": give one of them a `slug` of its own',
  'This took longer to read than the {seconds} s it is given',
  'A widget cannot be called "{name}": {owner} has one called that',
  'Did you mean "{name}"?',
  // the page that lists what the plugin made of the config, for whoever develops with it
  'Widgets', 'What the plugin made of the config. Every name is written as it is typed.',
  'Options', 'Ready-made widgets', 'Views', 'Sources',
  'Name', 'Label', 'Kind', 'Source', 'Width', 'What it shows', 'Component', 'Format', 'How it is read',
  'Declared', 'Discovered', 'Filters', 'Measures', 'Lists', 'Groups', 'Dates', 'Scopes',
  'Counted by the database', 'Added up by the database', 'Read record by record', 'Worked out by a function of its own',
  // why a measure is read record by record
  'sums is "records"', 'the collection keeps drafts', 'the database is not Postgres', 'the collection has hooks on what is read',
  '"{name}" is not a column the database holds as it is shown',
] as const

/** What is counted, as it is called for one and for more of it. */
export const PLURALS = [['record', 'records']] as const

export type WidgetString = typeof STRINGS[number]

/** The widgets' words in one language, and the project's own next to them. */
export type Dictionary = Partial<Record<WidgetString, string>> & Record<string, string>

/** What something counted is called in one language, by how the language counts it: `{ one: 'zapis', few: 'zapisa', other: 'zapisa' }`. */
export type Plurals = Record<string, Partial<Record<Intl.LDMLPluralRule, string>>>
