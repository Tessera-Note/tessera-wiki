import { Extension, type Range, type Command } from '@tiptap/core'
import type { Node as PMNode } from '@tiptap/pm/model'
import { Plugin, PluginKey, type Transaction } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'

export interface SearchAndReplaceOptions {
  searchResultClass: string
  disableRegex: boolean
}
type Query = {
  searchTerm: string
  replaceTerm: string
  caseSensitive: boolean
  resultIndex: number
}
export interface SearchAndReplaceStorage extends Query {
  results: Range[]
  lastSearchTerm: string
  lastCaseSensitive: boolean
  lastResultIndex: number
}
declare module '@tiptap/core' {
  interface Storage {
    searchAndReplace: SearchAndReplaceStorage
  }
  interface Commands<ReturnType> {
    search: {
      setSearchTerm: (value: string) => ReturnType
      setReplaceTerm: (value: string) => ReturnType
      setCaseSensitive: (enabled: boolean) => ReturnType
      nextSearchResult: () => ReturnType
      previousSearchResult: () => ReturnType
      resetIndex: () => ReturnType
      replace: () => ReturnType
      replaceAll: () => ReturnType
      selectCurrentItem: () => ReturnType
    }
  }
}
export const searchAndReplacePluginKey = new PluginKey<DecorationSet>('searchAndReplacePlugin')
const key = searchAndReplacePluginKey
export function findMatches(doc: PMNode, term: string, sensitive = false, regex = false): Range[] {
  if (!term) return []
  let pattern: RegExp
  try {
    pattern = new RegExp(
      regex ? term : term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
      sensitive ? 'gu' : 'giu',
    )
  } catch {
    return []
  }
  const matches: Range[] = []
  let start = 0
  let text = ''
  const flush = () => {
    if (!text) return
    for (const m of text.matchAll(pattern)) {
      if (!m[0].length) continue
      const from = start + m.index
      matches.push({ from, to: from + m[0].length })
    }
    text = ''
  }
  doc.descendants((node, pos) => {
    if (!node.isText) {
      flush()
      return !node.isAtom
    }
    if (pos !== start + text.length) flush()
    if (!text) start = pos
    text += node.text
  })
  flush()
  return matches
}
const initial = (): SearchAndReplaceStorage => ({
  results: [],
  searchTerm: '',
  replaceTerm: '',
  caseSensitive: false,
  resultIndex: 0,
  lastResultIndex: 0,
  lastSearchTerm: '',
  lastCaseSensitive: false,
})
function current(
  tr: Transaction,
  storage: SearchAndReplaceStorage,
  options: SearchAndReplaceOptions,
) {
  const q: Query = { ...storage, ...tr.getMeta(key) }
  const changed =
    tr.docChanged ||
    q.searchTerm !== storage.lastSearchTerm ||
    q.caseSensitive !== storage.lastCaseSensitive
  const results = changed
    ? findMatches(tr.doc, q.searchTerm, q.caseSensitive, !options.disableRegex)
    : storage.results
  const resultIndex = Math.max(0, Math.min(results.length - 1, q.resultIndex))
  return { ...q, results, resultIndex }
}
function patch(changes: Partial<Query>): Command {
  return ({ tr, dispatch }) => {
    if (dispatch) tr.setMeta(key, { ...tr.getMeta(key), ...changes })
    return true
  }
}
export const SearchAndReplace = Extension.create<SearchAndReplaceOptions, SearchAndReplaceStorage>({
  name: 'searchAndReplace',
  addOptions: () => ({ searchResultClass: 'search-result', disableRegex: true }),
  addStorage: initial,
  addCommands() {
    const read = (tr: Transaction) => current(tr, this.storage, this.options)
    const move =
      (dir: number): Command =>
      (props) => {
        const { resultIndex, results } = read(props.tr)
        if (!results.length) return false
        return patch({ resultIndex: (resultIndex + dir + results.length) % results.length })(props)
      }
    const replace =
      (all: boolean): Command =>
      ({ tr, dispatch }) => {
        const { results, resultIndex, replaceTerm } = read(tr)
        if (!results.length) return false
        if (!dispatch) return true
        const list = all ? results.slice().reverse() : [results[resultIndex]!]
        for (const { from, to } of list) {
          if (!replaceTerm) {
            tr.delete(from, to)
            continue
          }
          const marks = tr.doc.resolve(from).nodeAfter?.marks
          tr.replaceWith(from, to, tr.doc.type.schema.text(replaceTerm, marks))
        }
        return true
      }
    return {
      setSearchTerm: (searchTerm) => patch({ searchTerm, resultIndex: 0 }),
      setReplaceTerm: (replaceTerm) => patch({ replaceTerm }),
      setCaseSensitive: (caseSensitive) => patch({ caseSensitive, resultIndex: 0 }),
      resetIndex: () => patch({ resultIndex: 0 }),
      nextSearchResult: () => move(1),
      previousSearchResult: () => move(-1),
      replace: () => replace(false),
      replaceAll: () => replace(true),
      selectCurrentItem: () => (props) => {
        const { from, to } = props.tr.selection
        const i = read(props.tr).results.findIndex((r) => r.from === from && r.to === to)
        return i !== -1 && patch({ resultIndex: i })(props)
      },
    }
  },
  addProseMirrorPlugins() {
    const cls = this.options.searchResultClass
    return [
      new Plugin<DecorationSet>({
        key,
        state: {
          init: () => DecorationSet.empty,
          apply: (tr, previous) => {
            if (!tr.docChanged && !tr.getMeta(key)) return previous
            const s = current(tr, this.storage, this.options)
            Object.assign(this.storage, s, {
              lastSearchTerm: s.searchTerm,
              lastCaseSensitive: s.caseSensitive,
              lastResultIndex: s.resultIndex,
            })
            return DecorationSet.create(
              tr.doc,
              s.results.map(({ from, to }, index) =>
                Decoration.inline(from, to, {
                  class: index === s.resultIndex ? cls + ' ' + cls + '-current' : cls,
                }),
              ),
            )
          },
        },
        props: { decorations: (state) => key.getState(state) },
      }),
    ]
  },
})
