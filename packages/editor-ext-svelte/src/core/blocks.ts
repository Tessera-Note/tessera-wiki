import { Node, mergeAttributes, type Attributes, type Command, type Editor } from '@tiptap/core'
import type { Node as PMNode } from '@tiptap/pm/model'
import { Selection } from '@tiptap/pm/state'
import type { HtmlOptions } from './attributes.js'

export const put =
  (type: string, attrs?: object): Command =>
  ({ commands }) =>
    commands.insertContent({ type, attrs })

type Shape = {
  mark?: string
  inline?: boolean
  attributes?: Attributes
  draggable?: boolean
  isolating?: boolean
  defining?: boolean
}

export function leaf(name: string, shape: Shape = {}) {
  const { inline = false, mark = name, attributes = {}, ...flags } = shape
  const tag = inline ? 'span' : 'div'
  return Node.create<HtmlOptions>({
    name,
    inline,
    group: inline ? 'inline' : 'block',
    atom: true,
    ...flags,
    addOptions: () => ({ HTMLAttributes: {} }),
    addAttributes: () => attributes,
    parseHTML: () => [{ tag: `${tag}[data-type="${mark}"]` }],
    renderHTML({ HTMLAttributes }) {
      return [
        tag,
        mergeAttributes(this.options.HTMLAttributes, HTMLAttributes, { 'data-type': mark }),
      ]
    },
  })
}

type Frame = Omit<Shape, 'mark' | 'inline' | 'draggable'> & {
  content: string
  group?: string
  selectable?: boolean
  look?: (node: PMNode) => Record<string, string> | undefined
}

export function frame(name: string, { attributes = {}, look, ...spec }: Frame) {
  return Node.create<HtmlOptions>({
    name,
    ...spec,
    addOptions: () => ({ HTMLAttributes: {} }),
    addAttributes: () => attributes,
    parseHTML: () => [{ tag: `div[data-type="${name}"]` }],
    renderHTML({ node, HTMLAttributes }) {
      const own = { 'data-type': name, ...look?.(node) }
      return ['div', mergeAttributes(this.options.HTMLAttributes, HTMLAttributes, own), 0]
    },
  })
}

export function continueBelow(editor: Editor, depth: number, line: PMNode | null, drop = true) {
  return editor.commands.command(({ tr, dispatch }) => {
    const { $from } = tr.selection
    const place = $from.indexAfter(depth - 1)
    if (!line || !$from.node(depth - 1).canReplaceWith(place, place, line.type)) return false
    if (dispatch) {
      const below = $from.after(depth)
      tr.insert(below, line)
      tr.setSelection(Selection.near(tr.doc.resolve(below + 1)))
      if (drop) tr.delete($from.before(), $from.after())
      tr.scrollIntoView()
    }
    return true
  })
}
