import { findParentNode } from '@tiptap/core'
import type { Node as PMNode } from '@tiptap/pm/model'
import { NodeSelection, Plugin, type EditorState } from '@tiptap/pm/state'
import { fields, transient } from '../core/attributes.js'
import { frame, leaf, put } from '../core/blocks.js'

export const Subpages = leaf('subpages', { draggable: true, isolating: true }).extend({
  addCommands() {
    return { insertSubpages: () => put(this.name) }
  },
})

export const PageBreak = leaf('pageBreak').extend({
  renderHTML(props) {
    const [tag, attributes] = this.parent!(props) as unknown as [string, object]
    return [tag, { ...attributes, class: 'page-break' }]
  },
  addCommands() {
    return { setPageBreak: () => put(this.name) }
  },
})

const baseSelected = ({ selection }: EditorState) =>
  selection instanceof NodeSelection && selection.node.type.name === 'base'

export const BaseEmbed = leaf('base', {
  mark: 'base-embed',
  draggable: true,
  attributes: { ...fields({ pageId: {} }), pendingKey: transient },
}).extend({
  extendNodeSchema: ({ name }) => (name === 'base' ? { disableDropCursor: true } : {}),
  addCommands() {
    return { insertBaseEmbed: (attrs) => put(this.name, attrs) }
  },
  addKeyboardShortcuts() {
    const keep = () => baseSelected(this.editor.state)
    return { Backspace: keep, Delete: keep }
  },
  addProseMirrorPlugins() {
    const keep = ({ state }: { state: EditorState }) => baseSelected(state)
    return [new Plugin({ props: { handleTextInput: keep, handlePaste: keep } })]
  },
})

const SOURCE = 'transclusionSource'
const REFERENCE = 'transclusionReference'
const synced = (node: PMNode) => node.type.name === SOURCE || node.type.name === REFERENCE

function has(node: PMNode, test: (node: PMNode) => boolean): boolean {
  let found = false
  node.descendants((child) => {
    found ||= test(child)
    return !found
  })
  return found
}

export const TransclusionReference = leaf(REFERENCE, {
  attributes: fields({ sourcePageId: {}, transclusionId: {} }),
})

export const TransclusionSource = frame(SOURCE, {
  group: 'block',
  content: 'block+',
  defining: true,
  isolating: true,
  attributes: fields({ id: {} }),
}).extend({
  addCommands() {
    const around = findParentNode((node) => node.type === this.type)
    return {
      insertTransclusionSource:
        () =>
        ({ commands, tr }) =>
          !around(tr.selection) &&
          commands.insertContent({ type: this.name, content: [{ type: 'paragraph' }] }),
    }
  },
  addProseMirrorPlugins() {
    const answers = new WeakMap<PMNode, boolean>()
    const fits = (node: PMNode): boolean => {
      let answer = answers.get(node)
      if (answer === undefined) {
        answer =
          node.type === this.type
            ? !has(node, synced) &&
              !node.children.some(({ type }) => type.name === 'pageBreak' || type.name === 'base')
            : node.children.every(fits)
        answers.set(node, answer)
      }
      return answer
    }
    return [new Plugin({ filterTransaction: (tr) => !tr.docChanged || fits(tr.doc) })]
  },
})
