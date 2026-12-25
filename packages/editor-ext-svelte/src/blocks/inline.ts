import { mergeAttributes, Node, nodeInputRule } from '@tiptap/core'
import { PluginKey } from '@tiptap/pm/state'
import type { DOMOutputSpec, Node as PMNode } from '@tiptap/pm/model'
import { Suggestion, type SuggestionOptions } from '@tiptap/suggestion'
import { fields, textContent } from '../core/attributes.js'
import { customView, viewDefaults, type ViewOptions } from '../core/view.js'

export type StatusColor = 'gray' | 'blue' | 'green' | 'yellow' | 'red' | 'purple'
export type StatusStorage = { autoOpen: boolean }
export type StatusOption = ViewOptions
export type Formula = { text?: string }
declare module '@tiptap/core' {
  interface Storage {
    status: StatusStorage
  }
  interface Commands<ReturnType> {
    status: { setStatus: (attributes?: { text?: string; color?: string }) => ReturnType }
    mathInline: { setMathInline: (attrs?: Formula) => ReturnType }
    mathBlock: { setMathBlock: (attrs?: Formula) => ReturnType }
  }
}
export const Status = Node.create<StatusOption, StatusStorage>({
  name: 'status',
  inline: true,
  group: 'inline',
  atom: true,
  draggable: true,
  addOptions: viewDefaults,
  addStorage: () => ({ autoOpen: false }),
  addAttributes: () => ({ ...fields({ color: { initial: 'gray' } }), text: textContent }),
  parseHTML: () => [{ tag: 'span[data-type="status"]' }],
  renderHTML({ node, HTMLAttributes }) {
    return [
      'span',
      mergeAttributes(this.options.HTMLAttributes, HTMLAttributes, { 'data-type': this.name }),
      String(node.attrs.text),
    ]
  },
  renderText: ({ node }) => String(node.attrs.text),
  addNodeView() {
    return customView(this.options)
  },
  addCommands() {
    return {
      setStatus:
        (attrs) =>
        ({ commands, dispatch }) => {
          const done = commands.insertContent({ type: this.name, attrs })
          if (dispatch && done) this.storage.autoOpen = true
          return done
        },
    }
  },
})
function formula(inline: boolean) {
  const tag = inline ? 'span' : 'div'
  const name = inline ? 'mathInline' : 'mathBlock'
  const find = inline ? /(?:^|\s)(\$\$([^$\n]+)\$\$)$/ : /(?:^|\s)(\$\$\$([^$]+)\$\$\$)$/
  return Node.create<ViewOptions>({
    name,
    inline,
    group: inline ? 'inline' : 'block',
    atom: true,
    isolating: !inline,
    addOptions: viewDefaults,
    addAttributes: () => ({ text: textContent }),
    parseHTML: () => [{ tag: tag + '[data-type="' + name + '"][data-katex]' }],
    renderHTML({ HTMLAttributes, node }) {
      return [
        tag,
        mergeAttributes(this.options.HTMLAttributes, HTMLAttributes, {
          'data-type': this.name,
          'data-katex': 'true',
        }),
        String(node.attrs.text),
      ]
    },
    renderText: ({ node }) => String(node.attrs.text),
    addInputRules() {
      return [
        nodeInputRule({ type: this.type, find, getAttributes: (match) => ({ text: match[2] }) }),
      ]
    },
    addNodeView() {
      return customView(this.options)
    },
  })
}
export const MathInline = formula(true).extend({
  addCommands() {
    return {
      setMathInline:
        (attrs) =>
        ({ commands }) =>
          commands.insertContent({ type: this.name, attrs }),
    }
  },
})
export const MathBlock = formula(false).extend({
  addCommands() {
    return {
      setMathBlock:
        (attrs) =>
        ({ commands }) =>
          commands.insertContent({ type: this.name, attrs }),
    }
  },
})

export interface MentionNodeAttrs {
  id: string | null
  label?: string | null
  entityType: 'user' | 'page'
  entityId?: string | null
  slugId?: string | null
  creatorId?: string
  anchorId?: string
}
type MentionContext<T, A extends object> = { options: MentionOptions<T, A>; node: PMNode }
export type MentionOptions<T = unknown, A extends object = MentionNodeAttrs> = {
  HTMLAttributes: Record<string, unknown>
  deleteTriggerWithBackspace: boolean
  suggestion: Omit<SuggestionOptions<T, A>, 'editor'>
  renderHTML: (ctx: MentionContext<T, A>) => DOMOutputSpec
  renderText: (ctx: MentionContext<T, A>) => string
}
export const MentionPluginKey = new PluginKey('mention')
function label(node: PMNode) {
  return String(node.attrs.label ?? node.attrs.entityId ?? node.attrs.id ?? '')
}
export const Mention = Node.create<MentionOptions>({
  name: 'mention',
  priority: 101,
  atom: true,
  group: 'inline',
  inline: true,
  draggable: true,
  addOptions() {
    return {
      HTMLAttributes: {},
      deleteTriggerWithBackspace: false,
      renderText: ({ options, node }) => (options.suggestion.char ?? '@') + label(node),
      renderHTML: ({ options, node }) => [
        'span',
        options.HTMLAttributes,
        (node.attrs.entityType === 'user' ? (options.suggestion.char ?? '@') : '') + label(node),
      ],
      suggestion: {
        char: '@',
        pluginKey: MentionPluginKey,
        allow: ({ state, range }) => {
          const p = state.doc.resolve(range.from)
          return p.parent.canReplaceWith(p.index(), p.index(), state.schema.nodes.mention!)
        },
        command: ({ editor, range, props }) => {
          const space = editor.state.doc.resolve(range.to).nodeAfter?.text?.startsWith(' ')
          editor
            .chain()
            .focus()
            .insertContentAt({ from: range.from, to: range.to + Number(!!space) }, [
              { type: 'mention', attrs: { ...props } },
              { type: 'text', text: ' ' },
            ])
            .run()
        },
      },
    }
  },
  addAttributes: () =>
    fields({
      id: {},
      label: {},
      entityType: {},
      entityId: {},
      slugId: {},
      creatorId: {},
      anchorId: {},
    }),
  parseHTML: () => [{ tag: 'span[data-type="mention"]' }],
  renderHTML({ node, HTMLAttributes }) {
    const attrs = mergeAttributes(this.options.HTMLAttributes, HTMLAttributes, {
      'data-type': this.name,
    })
    const html = this.options.renderHTML({
      options: { ...this.options, HTMLAttributes: attrs },
      node,
    })
    return typeof html === 'string' ? ['span', attrs, html] : html
  },
  renderText({ node }) {
    return this.options.renderText({ options: this.options, node })
  },
  addKeyboardShortcuts() {
    return {
      Backspace: () =>
        this.editor.commands.command(({ tr }) => {
          const { $from, empty } = tr.selection
          if (!empty || $from.nodeBefore?.type !== this.type) return false
          tr.insertText(
            this.options.deleteTriggerWithBackspace ? '' : (this.options.suggestion.char ?? '@'),
            $from.pos - 1,
            $from.pos,
          )
          return true
        }),
    }
  },
  addProseMirrorPlugins() {
    return [Suggestion({ ...this.options.suggestion, editor: this.editor })]
  },
})
