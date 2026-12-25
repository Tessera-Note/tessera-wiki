import { mergeAttributes } from '@tiptap/core'
import { Heading as StandardHeading } from '@tiptap/extension-heading'
import { Highlight as StandardHighlight } from '@tiptap/extension-highlight'
import { Link } from '@tiptap/extension-link'
import {
  CodeBlockLowlight,
  type CodeBlockLowlightOptions as LowlightOptions,
} from '@tiptap/extension-code-block-lowlight'
import { Plugin, Selection, TextSelection } from '@tiptap/pm/state'
import { GapCursor } from '@tiptap/pm/gapcursor'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import { common, createLowlight } from 'lowlight'
import { background, fields } from '../core/attributes.js'
import { copyToClipboard } from '../core/helpers.js'
import { customView, type ViewOptions } from '../core/view.js'
export const Highlight = StandardHighlight.extend({
  addAttributes: () => ({
    color: background('color', 'data-color'),
    ...fields({ colorName: { name: 'data-highlight-color-name', decode: (v) => v.toLowerCase() } }),
  }),
})

export const LinkExtension = Link.extend({
  inclusive: false,
  addAttributes() {
    return {
      ...this.parent?.(),
      ...fields({
        internal: {
          initial: false,
          decode: (v) => v === 'true',
          encode: (v) => (v ? 'true' : null),
        },
      }),
    }
  },
  addProseMirrorPlugins() {
    const type = this.type
    return [
      ...(this.parent?.() ?? []),
      new Plugin({
        props: {
          handleKeyDown(view, e) {
            const s = view.state.selection
            if (e.key !== 'Escape' || s.empty || !(s instanceof TextSelection)) return false
            view.dispatch(view.state.tr.setSelection(Selection.near(s.$to)))
            return true
          },
          handleTextInput(view, from, to, text) {
            const { state } = view
            if (view.composing || state.storedMarks || from !== to) return false
            const p = state.doc.resolve(from)
            const before = type.isInSet(p.nodeBefore?.marks ?? [])
            const after = type.isInSet(p.nodeAfter?.marks ?? [])
            if ((!before && !after) || (before && after && before.eq(after))) return false
            view.dispatch(
              state.tr
                .insertText(text, from, to)
                .removeMark(from, from + text.length, type)
                .scrollIntoView(),
            )
            return true
          },
        },
      }),
    ]
  },
})

export const Heading = StandardHeading.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      id: {
        default: null,
        parseHTML: (e) => e.id || e.dataset.id || null,
        renderHTML: (a) => (a.id ? { id: a.id, 'data-id': a.id } : {}),
      },
    }
  },
  renderHTML({ node, HTMLAttributes }) {
    const level = this.options.levels.includes(node.attrs.level)
      ? node.attrs.level
      : this.options.levels[0]
    return ['h' + level, mergeAttributes(this.options.HTMLAttributes, HTMLAttributes), 0]
  },
  addProseMirrorPlugins() {
    const type = this.type
    return [
      new Plugin({
        props: {
          decorations({ doc }) {
            const list: Decoration[] = []
            doc.descendants((node, pos) => {
              const id = node.attrs.id
              if (node.type !== type || !id || !node.content.size) return
              list.push(
                Decoration.widget(
                  pos + node.nodeSize - 1,
                  (view) => {
                    const button = view.dom.ownerDocument.createElement('button')
                    button.className = 'link-btn'
                    button.type = 'button'
                    button.setAttribute('aria-label', 'Copy link')
                    const text = button.appendChild(button.ownerDocument.createElement('span'))
                    text.className = 'link-btn-content'
                    text.textContent = '#'
                    button.onmousedown = (e) => e.preventDefault()
                    button.onclick = (e) => {
                      e.stopPropagation()
                      const url = new URL(button.ownerDocument.location.href)
                      url.hash = id
                      copyToClipboard(url.href)
                      text.textContent = 'Copied'
                      setTimeout(() => {
                        text.textContent = '#'
                      }, 1600)
                    }
                    return button
                  },
                  { key: 'copy-' + id, side: 1, stopEvent: () => true },
                ),
              )
            })
            return DecorationSet.create(doc, list)
          },
        },
      }),
    ]
  },
})

export type CodeBlockLowlightOptions = LowlightOptions & ViewOptions
export const CustomCodeBlock = CodeBlockLowlight.extend<CodeBlockLowlightOptions>({
  priority: 101,
  selectable: true,
  isolating: true,
  addOptions() {
    return { ...this.parent!(), lowlight: createLowlight(common), view: null }
  },
  addNodeView() {
    return customView(this.options)
  },
  addKeyboardShortcuts() {
    const parent = this.parent?.()
    const jump = (sign: 1 | -1) => () => {
      const { state, view, commands } = this.editor
      const { $from, empty } = state.selection
      if (
        !empty ||
        !$from.depth ||
        !$from.parent.isTextblock ||
        $from.parentOffset !== (sign > 0 ? $from.parent.content.size : 0)
      )
        return false
      const p = state.doc.resolve(sign > 0 ? $from.after() : $from.before())
      const next = sign > 0 ? p.nodeAfter : p.nodeBefore
      const inCode = $from.parent.type === this.type
      if (!next) return inCode && sign > 0 && !!this.options.exitOnArrowDown && commands.exitCode()
      const diagram = next.type === this.type && next.attrs.language === 'mermaid'
      if (!diagram && !inCode) return false
      const target = diagram
        ? TextSelection.create(state.doc, p.pos + sign)
        : next.type.spec.isolating && !next.isAtom && !next.isTextblock
          ? new GapCursor(p)
          : Selection.near(p, sign)
      view.dispatch(state.tr.setSelection(target).scrollIntoView())
      return true
    }
    return {
      ...parent,
      ArrowDown: jump(1),
      ArrowUp: jump(-1),
      'Mod-a': () => {
        const { $from } = this.editor.state.selection
        return (
          $from.parent.type === this.type &&
          this.editor.commands.setTextSelection({ from: $from.start(), to: $from.end() })
        )
      },
    }
  },
})
