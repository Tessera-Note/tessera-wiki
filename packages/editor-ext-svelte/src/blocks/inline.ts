import { nodeInputRule } from '@tiptap/core'
import { fields, textContent } from '../core/attributes.js'
import { leaf, put } from '../core/blocks.js'

declare module '@tiptap/core' {
  interface Storage {
    status: { autoOpen: boolean }
  }
}

function written(name: string, shape: Parameters<typeof leaf>[1], marks: object = {}) {
  return leaf(name, shape).extend({
    renderHTML(props) {
      const [tag, attributes] = this.parent!(props) as unknown as [string, object]
      return [tag, { ...attributes, ...marks }, String(props.node.attrs.text)]
    },
    renderText: ({ node }) => String(node.attrs.text),
  })
}

export const Status = written('status', {
  inline: true,
  draggable: true,
  attributes: { ...fields({ color: { initial: 'gray' } }), text: textContent },
}).extend({
  addStorage: () => ({ autoOpen: false }),
  addCommands() {
    return {
      setStatus: (attrs) => (props) => {
        const placed = put(this.name, attrs)(props)
        if (placed && props.dispatch) this.storage.autoOpen = true
        return placed
      },
    }
  },
})

function formula(name: string, inline: boolean, source: RegExp) {
  const shape = { inline, isolating: !inline, attributes: { text: textContent } }
  return written(name, shape, { 'data-katex': 'true' }).extend({
    parseHTML: () => [{ tag: `${inline ? 'span' : 'div'}[data-type="${name}"][data-katex]` }],
    addInputRules() {
      const getAttributes = ([, , text]: RegExpMatchArray) => ({ text })
      return [nodeInputRule({ type: this.type, find: source, getAttributes })]
    },
  })
}
export const MathInline = formula('mathInline', true, /(?:^|\s)(\$\$([^$\n]+)\$\$)$/).extend({
  addCommands() {
    return { setMathInline: (attrs) => put(this.name, attrs) }
  },
})
export const MathBlock = formula('mathBlock', false, /(?:^|\s)(\$\$\$([^$]+)\$\$\$)$/).extend({
  addCommands() {
    return { setMathBlock: (attrs) => put(this.name, attrs) }
  },
})

type Attrs = Record<string, unknown>
const nameOf = ({ label, entityId, id }: Attrs) => String(label ?? entityId ?? id ?? '')

export const Mention = leaf('mention', {
  inline: true,
  draggable: true,
  attributes: fields({
    id: {},
    label: {},
    entityType: {},
    entityId: {},
    slugId: {},
    creatorId: {},
    anchorId: {},
  }),
}).extend({
  priority: 101,
  renderHTML(props) {
    const [tag, attributes] = this.parent!(props) as unknown as [string, object]
    const { attrs } = props.node
    return [tag, attributes, (attrs.entityType === 'user' ? '@' : '') + nameOf(attrs)]
  },
  renderText: ({ node }) => '@' + nameOf(node.attrs),
  addKeyboardShortcuts() {
    return {
      Backspace: () =>
        this.editor.commands.command(({ tr }) => {
          const { $from, empty } = tr.selection
          if (!empty || $from.nodeBefore?.type !== this.type) return false
          tr.insertText('@', $from.pos - 1, $from.pos)
          return true
        }),
    }
  },
})
