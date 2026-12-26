import { Extension, type Command, type Range } from '@tiptap/core'
import type { Node as PMNode } from '@tiptap/pm/model'
import { Plugin, PluginKey, type EditorState, type Transaction } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'

type Found = { results: Range[]; resultIndex: number }
type Search = Found & {
  term: string
  strict: boolean
  replacement: string
  marks: DecorationSet
}
declare module '@tiptap/core' {
  interface Storage {
    searchAndReplace: Found
  }
}

const key = new PluginKey<Search>('search')
const ATOM = '\uFFFC'

function find(doc: PMNode, term: string, strict: boolean): Range[] {
  const results: Range[] = []
  if (!term || term.includes(ATOM)) return results
  const pattern = new RegExp(term.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&'), strict ? 'gu' : 'giu')
  doc.descendants((line, pos) => {
    if (!line.isTextblock) return true
    const text = line.textBetween(0, line.content.size, null, ATOM)
    for (const { index, 0: match } of text.matchAll(pattern)) {
      const from = pos + 1 + index
      results.push({ from, to: from + match.length })
    }
    return false
  })
  return results
}

function pending(tr: Transaction, state: EditorState): Search {
  const last = key.getState(state)!
  const next: Search = { ...last, ...tr.getMeta(key) }
  if (tr.docChanged || next.term !== last.term || next.strict !== last.strict)
    next.results = find(tr.doc, next.term, next.strict)
  next.resultIndex = Math.max(0, Math.min(next.resultIndex, next.results.length - 1))
  return next
}

const change =
  (part: Partial<Search>): Command =>
  ({ tr, dispatch }) => {
    if (dispatch) tr.setMeta(key, { ...tr.getMeta(key), ...part })
    return true
  }

const step =
  (by: 1 | -1): Command =>
  (props) => {
    const { results, resultIndex } = pending(props.tr, props.state)
    const count = results.length
    return count > 0 && change({ resultIndex: (resultIndex + by + count) % count })(props)
  }

const substitute =
  (everywhere: boolean): Command =>
  ({ tr, state, dispatch }) => {
    const { results, resultIndex, replacement } = pending(tr, state)
    if (!results.length) return false
    if (!dispatch) return true
    for (const { from, to } of everywhere ? results.toReversed() : [results[resultIndex]!]) {
      const marks = tr.doc.nodeAt(from)?.marks
      if (replacement) tr.replaceWith(from, to, state.schema.text(replacement, marks))
      else tr.delete(from, to)
    }
    return true
  }

export const SearchAndReplace = Extension.create<object, Found>({
  name: 'searchAndReplace',
  addStorage: () => ({ results: [], resultIndex: 0 }),

  addCommands: () => ({
    setSearchTerm: (term) => change({ term, resultIndex: 0 }),
    setCaseSensitive: (strict) => change({ strict, resultIndex: 0 }),
    setReplaceTerm: (replacement) => change({ replacement }),
    resetIndex: () => change({ resultIndex: 0 }),
    nextSearchResult: () => step(1),
    previousSearchResult: () => step(-1),
    replace: () => substitute(false),
    replaceAll: () => substitute(true),
    selectCurrentItem: () => (props) => {
      const { from, to } = props.tr.selection
      const { results } = pending(props.tr, props.state)
      const resultIndex = results.findIndex((match) => match.from === from && match.to === to)
      return resultIndex >= 0 && change({ resultIndex })(props)
    },
  }),

  addProseMirrorPlugins() {
    const draw = (doc: PMNode, { results, resultIndex }: Found) =>
      DecorationSet.create(
        doc,
        results.map(({ from, to }, index) => {
          const current = index === resultIndex ? ' search-result-current' : ''
          return Decoration.inline(from, to, { class: 'search-result' + current })
        }),
      )
    return [
      new Plugin<Search>({
        key,
        state: {
          init: () => ({
            term: '',
            strict: false,
            replacement: '',
            results: [],
            resultIndex: 0,
            marks: DecorationSet.empty,
          }),
          apply(tr, last, before) {
            if (!tr.docChanged && !tr.getMeta(key)) return last
            const next = pending(tr, before)
            return { ...next, marks: draw(tr.doc, next) }
          },
        },
        props: { decorations: (state) => key.getState(state)?.marks },
        view: () => ({
          update: ({ state }) => {
            const { results, resultIndex } = key.getState(state)!
            Object.assign(this.storage, { results, resultIndex })
          },
        }),
      }),
    ]
  },
})
