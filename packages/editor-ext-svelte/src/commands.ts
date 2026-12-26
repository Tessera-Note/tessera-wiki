import type { CalloutType } from './core/callout.js'

type Src = { src?: string }
type Uploaded = Src & { attachmentId?: string; size?: number }

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    page: {
      toggleCallout: (attrs?: { type: CalloutType }) => ReturnType
      updateCalloutType: (type: CalloutType) => ReturnType
      updateCalloutIcon: (icon: string) => ReturnType

      setDetails: () => ReturnType
      unsetDetails: () => ReturnType
      toggleDetails: () => ReturnType

      insertColumns: (attrs?: { layout?: string }) => ReturnType
      insertTransclusionSource: () => ReturnType
      insertBaseEmbed: (attrs: { pageId: string; pendingKey?: string }) => ReturnType
      insertSubpages: () => ReturnType
      setPageBreak: () => ReturnType

      setStatus: (attrs?: { text?: string; color?: string }) => ReturnType
      setMathInline: (attrs?: { text?: string }) => ReturnType
      setMathBlock: (attrs?: { text?: string }) => ReturnType

      setImage: (attrs: Uploaded) => ReturnType
      setVideo: (attrs: Uploaded) => ReturnType
      setAudio: (attrs: Uploaded) => ReturnType
      setPdf: (attrs: Uploaded & { name?: string }) => ReturnType
      setAttachment: (attrs: {
        url?: string
        name?: string
        mime?: string
        size?: number
        attachmentId?: string
      }) => ReturnType
      setDrawio: (attrs?: Src) => ReturnType
      setExcalidraw: (attrs?: Src) => ReturnType
      setEmbed: (attrs?: Src & { provider: string }) => ReturnType

      indent: () => ReturnType
      outdent: () => ReturnType

      setComment: (id: string) => ReturnType
      setCommentDecoration: () => ReturnType
      unsetCommentDecoration: () => ReturnType

      setSearchTerm: (term: string) => ReturnType
      setReplaceTerm: (text: string) => ReturnType
      setCaseSensitive: (strict: boolean) => ReturnType
      nextSearchResult: () => ReturnType
      previousSearchResult: () => ReturnType
      resetIndex: () => ReturnType
      selectCurrentItem: () => ReturnType
      replace: () => ReturnType
      replaceAll: () => ReturnType
    }
  }
}
