import { Mark, mergeAttributes, type Command } from '@tiptap/core'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import { fields, type HtmlOptions } from '../core/attributes.js'

export const commentMarkClass = 'comment-mark'
export const commentDecorationMetaKey = 'decorateComment'
export type ICommentOptions = HtmlOptions
export interface ICommentStorage {
  activeCommentId: string | null
}
declare module '@tiptap/core' {
  interface Storage {
    comment: ICommentStorage
  }
  interface Commands<ReturnType> {
    comment: {
      setComment: (id: string) => ReturnType
      unsetComment: (id: string) => ReturnType
      setCommentResolved: (id: string, resolved: boolean) => ReturnType
      setCommentDecoration: () => ReturnType
      unsetCommentDecoration: () => ReturnType
    }
  }
}

function editThread(id: string, resolved?: boolean): Command {
  return ({ tr, dispatch }) => {
    if (!id.trim()) return false
    let found = false
    tr.doc.descendants((node, pos) => {
      if (!node.isInline) return
      for (const mark of node.marks) {
        if (mark.type.name !== 'comment' || mark.attrs.commentId !== id) continue
        found = true
        if (!dispatch || resolved === mark.attrs.resolved) continue
        const end = pos + node.nodeSize
        tr.removeMark(pos, end, mark)
        if (resolved !== undefined)
          tr.addMark(pos, end, mark.type.create({ ...mark.attrs, resolved }))
      }
    })
    return found
  }
}
const toggle =
  (enabled: boolean): Command =>
  ({ tr, dispatch }) => {
    if (dispatch) tr.setMeta(commentDecorationMetaKey, enabled)
    return true
  }
export const Comment = Mark.create<ICommentOptions, ICommentStorage>({
  name: 'comment',
  inclusive: false,
  exitable: true,
  excludes: '',
  addOptions: () => ({ HTMLAttributes: {} }),
  addStorage: () => ({ activeCommentId: null }),
  addAttributes: () => ({
    ...fields({ commentId: {} }),
    resolved: {
      default: false,
      parseHTML: (el) => el.hasAttribute('data-resolved') && el.dataset.resolved !== 'false',
      renderHTML: (attrs) => (attrs.resolved ? { 'data-resolved': 'true' } : {}),
    },
  }),
  parseHTML: () => [
    { tag: 'span[data-comment-id]', getAttrs: (el) => (el.dataset.commentId?.trim() ? {} : false) },
  ],
  renderHTML({ mark, HTMLAttributes }) {
    return [
      'span',
      mergeAttributes(this.options.HTMLAttributes, HTMLAttributes, {
        class: commentMarkClass + (mark.attrs.resolved ? ' resolved' : ''),
      }),
      0,
    ]
  },
  addCommands() {
    return {
      setCommentDecoration: () => toggle(true),
      unsetCommentDecoration: () => toggle(false),
      setComment:
        (id) =>
        ({ tr, dispatch }) => {
          if (!id?.trim()) return false
          const { from, to, empty } = tr.selection
          if (
            !empty &&
            !tr.doc.rangeHasMark(from, to, this.type) &&
            !tr.selection.$from.parent.type.allowsMarkType(this.type)
          )
            return false
          if (dispatch) {
            const mark = this.type.create({ commentId: id, resolved: false })
            if (empty) tr.addStoredMark(mark)
            else tr.addMark(from, to, mark)
          }
          return true
        },
      setCommentResolved: editThread,
      unsetComment: (id) => editThread(id),
    }
  },
  addProseMirrorPlugins() {
    const key = new PluginKey<DecorationSet>('commentSelection')
    return [
      new Plugin<DecorationSet>({
        key,
        state: {
          init: () => DecorationSet.empty,
          apply: (tr, old) => {
            const enabled = tr.getMeta(commentDecorationMetaKey)
            if (enabled === undefined) return old.map(tr.mapping, tr.doc)
            if (!enabled || tr.selection.empty) return DecorationSet.empty
            const { from, to } = tr.selection
            return DecorationSet.create(tr.doc, [
              Decoration.inline(from, to, { class: commentMarkClass }),
            ])
          },
        },
        props: {
          decorations: (s) => key.getState(s),
          handleDOMEvents: {
            click: (view, e) => {
              const target =
                e.target instanceof Element
                  ? e.target.closest<HTMLElement>('span[data-comment-id]')
                  : null
              if (
                !target ||
                !view.dom.contains(target) ||
                target.ownerDocument.getSelection()?.type === 'Range'
              )
                return false
              const commentId = target.dataset.commentId!
              this.storage.activeCommentId = commentId
              target.dispatchEvent(
                new CustomEvent('ACTIVE_COMMENT_EVENT', {
                  bubbles: true,
                  detail: { commentId, resolved: target.dataset.resolved === 'true' },
                }),
              )
              return false
            },
          },
        },
      }),
    ]
  },
})
