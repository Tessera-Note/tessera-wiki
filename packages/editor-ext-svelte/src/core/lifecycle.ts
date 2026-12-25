import { Extension } from '@tiptap/core'
import { Plugin } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import { UniqueID as Identity, generateUniqueIds } from '@tiptap/extension-unique-id'
import { generateNodeId } from './helpers.js'

declare module '@tiptap/core' {
  interface Storage {
    shared: SharedData
  }
}
export interface SharedData extends Record<string, unknown> {
  imagePreviews?: Record<string, string>
  audioPreviews?: Record<string, string>
  videoPreviews?: Record<string, string>
}
export const SharedStorage = Extension.create<Record<string, never>, SharedData>({
  name: 'shared',
  addStorage: () => ({}),
})
export const UniqueID = Identity.configure({ generateID: () => generateNodeId() })
export const addUniqueIdsToDoc = generateUniqueIds

export interface TrailingNodeExtensionOptions {
  node: string
  notAfter: string[]
}
export const TrailingNode = Extension.create<TrailingNodeExtensionOptions>({
  name: 'trailingNode',
  addOptions: () => ({ node: 'paragraph', notAfter: ['paragraph'] }),
  addProseMirrorPlugins() {
    const { node, notAfter } = this.options
    const excluded = new Set([node, ...notAfter])
    return [
      new Plugin({
        appendTransaction: (transactions, _, state) => {
          const { doc, schema } = state
          if (
            !this.editor.isEditable ||
            excluded.has(doc.lastChild?.type.name ?? '') ||
            transactions.every((t) => t.getMeta('__uniqueIDTransaction'))
          )
            return null
          const tail = schema.nodes[node]?.createAndFill()
          return tail && doc.canReplaceWith(doc.childCount, doc.childCount, tail.type)
            ? state.tr.insert(doc.content.size, tail)
            : null
        },
      }),
    ]
  },
})
export const Selection = Extension.create({
  name: 'selection',
  addProseMirrorPlugins() {
    return [
      new Plugin({
        props: {
          decorations: ({ doc, selection }) => {
            if (this.editor.isFocused || selection.empty) return null
            const { from, to } = selection
            return DecorationSet.create(doc, [Decoration.inline(from, to, { class: 'selection' })])
          },
        },
      }),
    ]
  },
})
