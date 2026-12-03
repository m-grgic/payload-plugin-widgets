import type { PayloadRequest, WidgetInstance, WidgetWidth } from 'payload'
import { startsWith, type Settings, type Widget } from './options'
import { sharedLayout } from './share'

// The dashboard somebody starts with: which of the ready-made widgets, how wide and in what order.

/** The widths Payload has, from the narrowest. */
export const WIDTHS: readonly WidgetWidth[] = ['x-small', 'small', 'medium', 'large', 'x-large', 'full']

/** How the starting dashboard is laid out, where the plugin's own way is not the one wanted. */
export interface Layout {
  /** Payload's cards of every collection, at the end. `false` to leave them out; there where it is left out. */
  collections?: boolean
  /**
   * `'figures'` puts the small tiles first and the wide ones after, each in the order `widgets` has them;
   * `'given'` keeps the order of `widgets` as it is. `'figures'` where it is left out.
   */
  order?: 'figures' | 'given'
  /**
   * A choice of period above the dashboard, for the whole of it: every figure and chart that names no period of
   * its own is read for the one chosen, and so is a list with `period: 'dashboard'`. `period: 'all'` keeps a
   * widget out of it. Left out, there is none.
   */
  range?: boolean
  /**
   * The last word: given what the plugin laid out for whoever asks, returns what they start with.
   *
   *   arrange: laid => laid.filter(({ widgetSlug }) => widgetSlug !== 'note')
   */
  arrange?: (laid: WidgetInstance[], args: { req: PayloadRequest }) => WidgetInstance[] | Promise<WidgetInstance[]>
}

const small = (widget: Widget) => (widget.kind === 'own' ? widget.size === 'tile' : widget.kind === 'figure')

/** The widths a widget can be dragged between: its kind's, stretched to take the width it was given. */
export const bounds = (widget: Widget): { minWidth: WidgetWidth; maxWidth: WidgetWidth } => {
  const [least, most] = small(widget) ? [0, 2] : [1, 5]
  const given = widget.width ? WIDTHS.indexOf(widget.width) : -1
  return { minWidth: WIDTHS[given < 0 ? least : Math.min(least, given)], maxWidth: WIDTHS[given < 0 ? most : Math.max(most, given)] }
}

/**
 * The dashboard somebody starts with, and what "Reset layout" goes back to: the ready-made widgets that are for
 * them, figures first unless the layout says otherwise. Everybody can then rearrange their own.
 */
export const layoutFor = async (settings: Settings, req: PayloadRequest): Promise<WidgetInstance[]> => {
  const { collections = true, order = 'figures', arrange } = settings.layout
  const mine = (await Promise.all(settings.widgets.map(async widget =>
    (await startsWith(settings, req, widget) ? [widget] : [])))).flat()
  // one list takes the row, two share it
  const wide = mine.filter(widget => !small(widget) && !widget.width).length === 1 ? 'full' : 'medium'
  const placed = (widget: Widget) => ({
    widgetSlug: widget.slug,
    width: widget.width ?? (small(widget) ? 'x-small' : wide),
    ...(small(widget) && widget.data ? { data: widget.data } : {}),
  })
  const laid = [
    ...(order === 'given' ? mine : [...mine.filter(small), ...mine.filter(widget => !small(widget))]).map(placed),
    // what was shared with them, after the project's own
    ...await sharedLayout(settings, req),
    ...(collections ? [{ widgetSlug: 'collections', width: 'full' }] : []),
    // the slugs are checked against the generated types, which are made from this very list
  ] as WidgetInstance[]
  return arrange ? arrange(laid, { req }) : laid
}
