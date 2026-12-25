<script lang="ts">
  import { onMount, untrack } from 'svelte'
  import { Editor, type EditorOptions, type JSONContent } from '@tiptap/core'
  import { createEditorExtensions } from '../dist/editor.js'

  type Props = {
    value?: JSONContent
    editable?: boolean
    options?: Partial<Omit<EditorOptions, 'element' | 'editable'>>
    onReady?: (editor: Editor) => void | (() => void)
    onChange?: (value: JSONContent, editor: Editor) => void
  }

  let { value = $bindable(), editable = true, options = {}, onReady, onChange }: Props = $props()
  let host: HTMLDivElement
  let instance = $state.raw<Editor>()
  let sent: JSONContent | undefined

  onMount(() => {
    const editor = new Editor({
      ...options,
      element: host,
      editable,
      extensions: options.extensions ?? createEditorExtensions(),
      content: value ?? options.content ?? '',
    })
    sent = value
    instance = editor
    const publish = ({ transaction }: { transaction: { docChanged: boolean } }) => {
      if (!transaction.docChanged) return
      sent = editor.getJSON()
      value = sent
      onChange?.(sent, editor)
    }
    editor.on('update', publish)
    const cleanup = onReady?.(editor)
    return () => {
      editor.off('update', publish)
      if (typeof cleanup === 'function') cleanup()
      editor.destroy()
      instance = undefined
    }
  })

  $effect(() => {
    const editor = instance
    const next = editable
    if (editor && editor.isEditable !== next) untrack(() => editor.setEditable(next))
  })
  $effect(() => {
    const editor = instance
    const input = value
    if (!editor || input === undefined || input === sent) return
    untrack(() => {
      const next = editor.schema.nodeFromJSON(input)
      next.check()
      if (!next.eq(editor.state.doc)) editor.commands.setContent(next, { emitUpdate: false })
      sent = input
    })
  })
</script>

<div class="tessera-editor" bind:this={host}></div>
