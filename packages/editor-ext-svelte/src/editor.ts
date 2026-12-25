export type { StarterKitOptions } from '@tiptap/starter-kit'
import type { Extensions, AnyExtension } from '@tiptap/core'
import { StarterKit } from '@tiptap/starter-kit'
import { TaskList, TaskItem } from '@tiptap/extension-list'
import { Callout } from './blocks/callout.js'
import { Columns, Column } from './blocks/columns.js'
import { Details, DetailsContent, DetailsSummary } from './blocks/details.js'
import { Mention, MathInline, MathBlock, Status } from './blocks/inline.js'
import {
  BaseEmbed,
  PageBreak,
  Subpages,
  TransclusionReference,
  TransclusionSource,
  TRANSCLUSION_SOURCE_ALLOWED_NODE_TYPES,
} from './blocks/references.js'
import { SharedStorage, TrailingNode, Selection, UniqueID } from './core/lifecycle.js'
import { CustomCodeBlock, Heading, Highlight, LinkExtension } from './editing/typography.js'
import { Comment } from './editing/comments.js'
import { Indent } from './editing/indent.js'
import { SearchAndReplace } from './editing/search.js'
import {
  Attachment,
  TiptapImage,
  TiptapVideo,
  TiptapAudio,
  TiptapPdf,
  Drawio,
  Excalidraw,
  Embed,
  type ResizeOptions,
} from './media/index.js'
import {
  CustomTable,
  TableCell,
  TableHeader,
  TableRow,
  TableDndExtension,
  TableHandleCommandsExtension,
  TableHeaderPin,
  TableReadonlySort,
} from './tables/index.js'
export * from './core/view.js'
export * from './core/helpers.js'
export * from './core/lifecycle.js'
export * from './blocks/callout.js'
export * from './blocks/columns.js'
export * from './blocks/details.js'
export * from './blocks/inline.js'
export * from './blocks/references.js'
export * from './editing/comments.js'
export * from './editing/indent.js'
export * from './editing/search.js'
export * from './editing/typography.js'
export * from './media/index.js'
export * from './tables/index.js'

export interface PresetOptions {
  resize?: ResizeOptions | false
  tables?: boolean
  ids?: boolean
  replace?: AnyExtension[]
  extra?: Extensions
}
export function createEditorExtensions({
  resize = { enabled: true, alwaysPreserveAspectRatio: true },
  tables = true,
  ids = true,
  replace = [],
  extra = [],
}: PresetOptions = {}): Extensions {
  const registered = new Map(replace.map((ext) => [ext.name, ext]))
  const inlineImage = registered.get('image')?.options.inline === true
  const permitted = [
    'paragraph',
    'heading',
    'bulletList',
    'orderedList',
    'taskList',
    'blockquote',
    'callout',
    'image',
    'video',
    'audio',
    'subpages',
    'attachment',
    'mathBlock',
    'details',
    'codeBlock',
  ]
  const content =
    '(' + permitted.filter((name) => name !== 'image' || !inlineImage).join(' | ') + ')+'
  const tableExtensions = tables
    ? [
        CustomTable.configure({ resizable: true }),
        TableRow,
        TableHeader.extend({ content }),
        TableCell.extend({ content }),
        TableDndExtension,
        TableHandleCommandsExtension,
        TableHeaderPin,
        TableReadonlySort,
      ]
    : []
  const allowed = TRANSCLUSION_SOURCE_ALLOWED_NODE_TYPES.filter((type) => {
    if (type === 'image') return !inlineImage
    if (type === 'youtube') return extra.some((e) => e.name === 'youtube')
    return type !== 'table' || tables
  })
  const result: Extensions = [
    StarterKit.configure({ heading: false, link: false, codeBlock: false, trailingNode: false }),
    TaskList,
    TaskItem.configure({ nested: true }),
    SharedStorage,
    Selection,
    Heading,
    LinkExtension,
    Highlight,
    Comment,
    Indent,
    CustomCodeBlock,
    Callout,
    Columns,
    Column,
    Details,
    DetailsContent,
    DetailsSummary,
    MathBlock,
    MathInline,
    Mention,
    Status,
    Subpages,
    BaseEmbed,
    PageBreak,
    TransclusionReference,
    TransclusionSource.configure({ allowedTypes: allowed }),
    SearchAndReplace,
    TiptapImage.configure({ resize }),
    TiptapVideo.configure({ resize }),
    Drawio.configure({ resize }),
    Excalidraw.configure({ resize }),
    TiptapAudio,
    Attachment,
    TiptapPdf,
    Embed,
    ...tableExtensions,
    ...(ids ? [UniqueID.configure({ types: ['heading', 'transclusionSource'] })] : []),
    TrailingNode,
    ...extra,
  ]
  for (const name of registered.keys())
    if (!result.some((e) => e.name === name))
      throw new RangeError('Unknown preset extension: ' + name)
  return result.map((ext) => registered.get(ext.name) ?? ext)
}
