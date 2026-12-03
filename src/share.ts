import type { Access, CollectionConfig, CollectionSlug, PayloadRequest, WidgetInstance } from 'payload'
import { once } from './memo'
import { renamed, type Settings } from './options'
import { KINDS, userMay } from './users'
import { accessArgs } from './versions'

// A widget somebody set up in the drawer, handed to the others: kept as a record of a collection the plugin adds
// where `userWidgets.share` says who may, and only then. What is kept is what the drawer kept, and no more to be
// believed: it is read for whoever looks, with their access and under `userWidgets` as their own would be.
// Nothing here may import a component: this is read by the Payload config.

/** The collection the shared widgets are records of. */
export const SHARED = 'widgets-shared'
/** The dashboard widget that stands for one of them. */
export const SHARED_WIDGET = 'shared'
/** How many of them a dashboard starts with at most, the oldest first. */
export const MOST_SHARED = 24
/** How long what the drawer kept may be, as JSON. */
const LONGEST = 8000

/** Who shares the widgets set up in the drawer, and with whom. */
export interface Sharing {
  /** Who may share a widget of theirs, and take one back: asked as Payload asks a collection. */
  access: Access
  /** Who has the shared ones: everybody who is signed in where it is left out. A `Where` is held against the shared widgets. */
  with?: Access
}

/** What a shared widget is kept as. */
export interface Shared { id: number | string; label: string; kind: string; data: Record<string, unknown>; by?: string }

/** `share` as it was given, written out; nothing where widgets are not shared. */
export const sharingOf = (settings: Settings): Sharing | undefined => {
  const rule = settings.userWidgets
  if (!rule || !rule.share) return undefined
  return typeof rule.share === 'function' ? { access: rule.share } : rule.share
}

/** Whoever makes a request, as one piece of text: their collection and their id. */
export const whoIs = (req: PayloadRequest) => (req.user ? `${req.user.collection}:${req.user.id}` : '')

const plain = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value)

/** What is kept, as a shared widget, where it is one: of a kind there is, with an object for what it was set to. */
const sound = (doc: unknown): Shared[] => {
  if (!plain(doc) || !(typeof doc.id === 'string' || typeof doc.id === 'number')) return []
  if (typeof doc.kind !== 'string' || !Object.hasOwn(KINDS, doc.kind) || !plain(doc.data)) return []
  return [{ id: doc.id, label: typeof doc.label === 'string' ? doc.label : '', kind: doc.kind, data: doc.data, ...(typeof doc.by === 'string' ? { by: doc.by } : {}) }]
}

/** The same whatever order the keys were kept in. */
const ordered = (value: unknown): unknown => (Array.isArray(value) ? value.map(ordered)
  : plain(value) ? Object.fromEntries(Object.keys(value).sort().filter(key => value[key] !== undefined && value[key] !== null).map(key => [key, ordered(value[key])]))
    : value)
/** Whether two widgets were set to the same. */
export const sameData = (one: unknown, other: unknown) => JSON.stringify(ordered(one)) === JSON.stringify(ordered(other))

/** The collection they are kept in: read by whom they are shared with, written by who may share. */
export const sharedCollection = (settings: Settings, sharing: Sharing): CollectionConfig => {
  const may: Access = async args => !!args.req.user && sharing.access(args)
  return {
    slug: SHARED,
    labels: { singular: settings.label('Shared widget'), plural: settings.label('Shared widgets') },
    admin: { useAsTitle: 'label', defaultColumns: ['label', 'kind', 'by', 'updatedAt'] },
    access: {
      read: async args => (!args.req.user ? false : sharing.with ? sharing.with(args) : true),
      create: may, update: may, delete: may,
    },
    fields: [
      { name: 'label', type: 'text', required: true, label: settings.label('Title') },
      { name: 'kind', type: 'select', required: true, label: settings.label('Widget'), options: Object.keys(KINDS).map(kind => ({ label: settings.label(kind === 'records' ? 'List' : kind === 'chart' ? 'Chart' : 'Figure'), value: kind })) },
      // what the drawer kept, as it kept it
      {
        name: 'data', type: 'json', required: true, label: settings.label('Settings'),
        validate: (value: unknown) => (plain(value) && JSON.stringify(value).length <= LONGEST ? true : 'An object, as the drawer keeps a widget'),
      },
      { name: 'by', type: 'text', label: settings.label('Shared by'), admin: { readOnly: true } },
    ],
    hooks: {
      // who shared it is whoever asked, whatever they sent
      beforeChange: [({ data, operation, req, originalDoc }) => ({ ...data, by: operation === 'create' ? whoIs(req) : (originalDoc as { by?: string } | undefined)?.by })],
    },
  } as CollectionConfig
}

/** Whether whoever makes the request may share a widget and take one back: asked once a request, and a no where it throws. */
export const mayShare = (settings: Settings, req: PayloadRequest): Promise<boolean> => {
  const sharing = sharingOf(settings)
  if (!sharing || !req.user) return Promise.resolve(false)
  return once(req, ['mayShare'], async () => {
    try {
      return !!await sharing.access(accessArgs(req, SHARED) as never)
    } catch {
      return false
    }
  })
}

/** The shared widgets whoever makes the request has, the oldest first: read as them, once a request. None where it cannot be read. */
export const sharedFor = (settings: Settings, req: PayloadRequest): Promise<Shared[]> => {
  if (!sharingOf(settings) || !req.user) return Promise.resolve([])
  return once(req, ['shared'], async () => {
    try {
      const found = await req.payload.find({ collection: SHARED as CollectionSlug, depth: 0, limit: MOST_SHARED, pagination: false, sort: 'createdAt', overrideAccess: false, user: req.user, req })
      return found.docs.flatMap(sound)
    } catch {
      return []
    }
  })
}

/** One of them, for whoever makes the request: nothing where it is gone, or not for them. */
export const sharedOne = async (settings: Settings, req: PayloadRequest, id: unknown): Promise<Shared | undefined> => {
  const key = plain(id) ? id.id : id
  if (!sharingOf(settings) || !req.user || !(typeof key === 'string' || typeof key === 'number') || key === '') return undefined
  const among = (await sharedFor(settings, req)).find(shared => String(shared.id) === String(key))
  if (among) return among
  return once(req, ['sharedOne', String(key)], async () => {
    try {
      return sound(await req.payload.findByID({ collection: SHARED as CollectionSlug, id: key, depth: 0, disableErrors: true, overrideAccess: false, user: req.user, req }))[0]
    } catch {
      return undefined
    }
  })
}

/** The one a widget was shared as, by whoever makes the request: of the same kind and set to the same. */
export const sharedAs = async (settings: Settings, req: PayloadRequest, kind: string, data: Record<string, unknown>): Promise<Shared | undefined> =>
  (await sharedFor(settings, req)).find(shared => shared.kind === kind && shared.by === whoIs(req) && sameData(shared.data, data))

/**
 * The shared widgets a dashboard starts with: those whoever asks has, and may have a widget of that kind and source
 * of at all. A figure is as narrow as a figure, the others as wide as a list.
 */
export const sharedLayout = async (settings: Settings, req: PayloadRequest): Promise<WidgetInstance[]> => {
  const theirs = await sharedFor(settings, req)
  const kept = await Promise.all(theirs.map(async shared =>
    (await userMay(settings, req, KINDS[shared.kind], String(renamed(settings.sources, shared.data).source)) ? [shared] : [])))
  return kept.flat().map(shared => ({ widgetSlug: SHARED_WIDGET, width: shared.kind === 'figure' ? 'x-small' : 'medium', data: { shared: shared.id } })) as unknown as WidgetInstance[]
}
