import { Extension, type Extensions, type JSONContent } from '@tiptap/core'
import { Plugin } from '@tiptap/pm/state'
import { UniqueID as Identifiers } from '@tiptap/extension-unique-id'
import { customAlphabet } from 'nanoid'

const identifier = customAlphabet('abcdefghijklmnopqrstuvwxyz', 12)
export const UniqueID = Identifiers.configure({ generateID: () => identifier() })

export function addUniqueIdsToDoc(doc: JSONContent, extensions: Extensions): JSONContent {
  const { types, attributeName, generateID } = extensions.find(
    (one) => one.name === UniqueID.name,
  )!.options
  const named = (node: JSONContent): JSONContent => ({
    ...node,
    ...(types.includes(node.type) &&
      !node.attrs?.[attributeName] && { attrs: { ...node.attrs, [attributeName]: generateID() } }),
    ...(node.content && { content: node.content.map(named) }),
  })
  return named(doc)
}

export const TrailingNode = Extension.create({
  name: 'trailingNode',
  addProseMirrorPlugins() {
    const { editor } = this
    return [
      new Plugin({
        appendTransaction(transactions, _, { doc, schema, tr }) {
          const opened = transactions.every((one) => one.getMeta('__uniqueIDTransaction'))
          if (opened || !editor.isEditable || doc.lastChild?.type.name === 'paragraph') return null
          return tr.insert(doc.content.size, schema.nodes.paragraph!.create())
        },
      }),
    ]
  },
})
