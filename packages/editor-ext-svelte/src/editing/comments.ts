import { Mark, mergeAttributes, type Command, type Range } from '@tiptap/core'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import { fields, type HtmlOptions } from '../core/attributes.js'

const drafted = new PluginKey<Range | null>('commentDraft')
const draft =
  (shown: boolean): Command =>
  ({ tr, dispatch }) => {
    if (dispatch) tr.setMeta(drafted, shown)
    return true
  }

export const Comment = Mark.create<HtmlOptions>({
  name: 'comment',
  inclusive: false,
  exitable: true,
  excludes: '',

  addOptions: () => ({ HTMLAttributes: {} }),
  addAttributes: () => ({
    ...fields({ commentId: {} }),
    resolved: {
      default: false,
      parseHTML: ({ dataset }) => dataset.resolved !== undefined && dataset.resolved !== 'false',
      renderHTML: ({ resolved }) => (resolved ? { 'data-resolved': 'true' } : {}),
    },
  }),
  parseHTML: () => [
    {
      tag: 'span[data-comment-id]',
      getAttrs: ({ dataset }) => (dataset.commentId!.trim() ? {} : false),
    },
  ],
  renderHTML({ mark, HTMLAttributes }) {
    const own = { class: mark.attrs.resolved ? 'comment-mark resolved' : 'comment-mark' }
    return ['span', mergeAttributes(this.options.HTMLAttributes, HTMLAttributes, own), 0]
  },

  addCommands() {
    return {
      setComment:
        (commentId) =>
        ({ tr, dispatch }) => {
          if (!commentId?.trim()) return false
          const mark = this.type.create({ commentId })
          const { from, to, empty, $from } = tr.selection
          if (empty) {
            if (dispatch) tr.addStoredMark(mark)
            return true
          }
          const fits =
            $from.parent.type.allowsMarkType(this.type) || tr.doc.rangeHasMark(from, to, this.type)
          if (fits && dispatch) tr.addMark(from, to, mark)
          return fits
        },
      setCommentDecoration: () => draft(true),
      unsetCommentDecoration: () => draft(false),
    }
  },

  addProseMirrorPlugins: () => [
    new Plugin<Range | null>({
      key: drafted,
      state: {
        init: () => null,
        apply(tr, range) {
          const { from, to, empty } = tr.selection
          const shown = tr.getMeta(drafted)
          if (shown !== undefined) return shown && !empty ? { from, to } : null
          if (!range || !tr.docChanged) return range
          const kept = { from: tr.mapping.map(range.from), to: tr.mapping.map(range.to, -1) }
          return kept.from < kept.to ? kept : null
        },
      },
      props: {
        decorations(state) {
          const range = drafted.getState(state)
          if (!range) return null
          const mark = Decoration.inline(range.from, range.to, { class: 'comment-mark' })
          return DecorationSet.create(state.doc, [mark])
        },
      },
    }),
  ],
})
