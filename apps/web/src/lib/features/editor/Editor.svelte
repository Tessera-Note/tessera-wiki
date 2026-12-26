<script lang="ts">
  import { untrack } from 'svelte';
  import {
    IconArrowBackUp,
    IconArrowForwardUp,
    IconBlockquote,
    IconBold,
    IconCode,
    IconH1,
    IconH2,
    IconH3,
    IconItalic,
    IconList,
    IconListCheck,
    IconListNumbers,
    IconListTree,
    IconMinus,
    IconPlus,
    IconSearch,
    IconSourceCode,
    IconSparkles,
    IconStrikethrough
  } from '@tabler/icons-svelte';
  import type { ComponentType } from 'svelte';
  import type { Editor as TiptapEditor } from '@tiptap/core';
  import { errorText } from '$lib/api/failure';
  import { locale } from '$lib/stores/i18n.svelte';
  import {
    ACCESS_CHANGED,
    ACCESS_REVOKED,
    DOCUMENT_UNREADABLE,
    collabAddress,
    collabToken,
    documentName,
    localCopyName,
    nextStatus,
    plainText,
    seedDecision
  } from './collab';
  import { presentPeople, type Present } from './presence';
  import { Suggest } from './menus/suggest.svelte';
  import AskAi from './menus/AskAi.svelte';
  import BubbleMenu from './menus/BubbleMenu.svelte';
  import CommentBox from './menus/CommentBox.svelte';
  import ConnectionRefused from './ConnectionRefused.svelte';
  import DocumentView from './DocumentView.svelte';
  import DragHandle from './menus/DragHandle.svelte';
  import EmptyStart from './EmptyStart.svelte';
  import FindReplace from './menus/FindReplace.svelte';
  import InsertMenu from './menus/InsertMenu.svelte';
  import LinkPanel from './menus/LinkPanel.svelte';
  import { runsLeft } from './menus/place';
  import SuggestMenu from './menus/SuggestMenu.svelte';
  import TableMenu from './menus/TableMenu.svelte';
  import Toc from './menus/Toc.svelte';
  import { insertImageFromUrl, kindOf, uploadAndInsert } from './upload';

  type Props = {
    pageId: string;
    content: unknown;
    editable: boolean;
    author: { id?: string | null; name: string; color: string; avatarUrl?: string | null };
    userId?: string | null;
    toolbar?: boolean;
    generative?: boolean;
    spaceId?: string | null;
    oncount?: (counted: { words: number; characters: number }) => void;
    onpresence?: (people: Present[]) => void;
  };
  const {
    pageId,
    content,
    editable,
    author,
    userId = null,
    spaceId = null,
    toolbar = true,
    generative = true,
    oncount,
    onpresence
  }: Props = $props();

  const t = $derived(locale.t);

  let host: HTMLDivElement;
  const EXTERNAL_ADDRESS = /^https?:\/\/\S+$/i;

  let status = $state<'connecting' | 'ready' | 'offline'>('connecting');
  let failure = $state<string | null>(null);
  let unreadable = $state<string | null>(null);
  let refused = $state(false);

  let ready = $state<TiptapEditor | null>(null);
  let synced = $state(false);
  let sheet: HTMLDivElement;
  let held = $state(0);
  let ticks = $state(0);

  function readActive(
    tick: number,
    name: string | null,
    attributes?: Record<string, unknown>
  ): boolean {
    void tick;
    if (!name) return false;
    return ready?.isActive(name, attributes) ?? false;
  }

  function fail(error: unknown) {
    failure = errorText(error, t);
  }

  let editor: TiptapEditor | null = null;
  let setEditable: ((value: boolean) => void) | null = null;
  let provider: { destroy: () => void } | null = null;
  let persistence: { destroy: () => void } | null = null;
  let waiting: ReturnType<typeof setTimeout> | null = null;

  const STORAGE_WAIT = 3000;

  let suggest = $state<Suggest | null>(null);

  let finding = $state(false);
  let toc = $state(false);
  let asking = $state(false);
  let inserting = $state<{
    left: number;
    rtl?: boolean;
    top: number;
    bottom: number;
  } | null>(null);
  let linking = $state<{
    left: number;
    rtl: boolean;
    bottom: number;
    existing: string | null;
  } | null>(null);
  let commenting = $state<{ left: number; rtl: boolean; bottom: number } | null>(null);

  const selection = $derived.by(() => {
    void ticks;
    const made = ready;
    if (!made || !made.isEditable) return null;
    const { from, to, empty } = made.state.selection;
    if (empty || from === to) return null;
    const start = made.view.coordsAtPos(from);
    const end = made.view.coordsAtPos(to);
    const rtl = runsLeft(made.view.dom);
    return {
      left: rtl ? Math.max(start.right, end.right) : Math.min(start.left, end.left),
      rtl,
      top: Math.min(start.top, end.top),
      bottom: Math.max(start.bottom, end.bottom)
    };
  });

  const inTable = $derived(readActive(ticks, 'table'));

  const empty = $derived.by(() => {
    void ticks;
    return synced && (ready?.isEmpty ?? false);
  });

  $effect(() => {
    const page = pageId;
    let cancelled = false;

    void (async () => {
      try {
        const [
          { Editor },
          { Collaboration },
          { CollaborationCaret },
          { HocuspocusProvider },
          { IndexeddbPersistence },
          Y,
          { editorExtensions }
        ] = await Promise.all([
          import('@tiptap/core'),
          import('@tiptap/extension-collaboration'),
          import('@tiptap/extension-collaboration-caret'),
          import('@hocuspocus/provider'),
          import('y-indexeddb'),
          import('yjs'),
          import('./extensions')
        ]);
        if (cancelled) return;

        const name = documentName(page);
        const document_ = new Y.Doc();
        const local = new IndexeddbPersistence(localCopyName(page), document_);
        persistence = local;

        const connection = new HocuspocusProvider({
          url: collabAddress(name),
          name,
          document: document_,
          token: async () => (await collabToken()).token,
          onStatus: ({ status: state }) => {
            status = nextStatus(status, state);
          },
          onDisconnect: () => {
            status = 'offline';
          },
          onAwarenessChange: ({ states }) => {
            onpresence?.(presentPeople(states, connection.awareness?.clientID ?? null));
          },
          onStateless: ({ payload }) => {
            let message: { type?: string; reason?: string; canEdit?: boolean };
            try {
              message = JSON.parse(payload);
            } catch {
              return;
            }

            if (message?.type === DOCUMENT_UNREADABLE) {
              unreadable = String(message.reason || '');
              setEditable?.(false);
              return;
            }
            if (message?.type === ACCESS_REVOKED) {
              failure = t('You no longer have access to this page.');
              setEditable?.(false);
              return;
            }
            if (message?.type === ACCESS_CHANGED) {
              setEditable?.(editable && message.canEdit !== false);
            }
          },
          onAuthenticationFailed: () => {
            refused = true;
          },
          onAuthenticated: () => {
            refused = false;
          }
        });
        provider = connection;

        const made = new Editor({
          element: host,
          editable,
          extensions: [
            ...editorExtensions((key, values) => t(key, values)),
            Collaboration.configure({ document: document_ }),
            CollaborationCaret.configure({ provider: connection, user: author })
          ],
          editorProps: {
            attributes: {
              class: 'tessera-doc focus:outline-none',
              'data-component': 'Editor'
            },
            handlePaste: (_view, event) => paste(event),
            handleDrop: (_view, event) => drop(event as DragEvent)
          }
        });
        editor = made;
        ready = made;
        suggest = new Suggest({
          editor: made,
          pageId: page,
          spaceId,
          userId,
          locale: locale.current,
          translate: (key) => t(key),
          fail
        });

        made.on('transaction', () => {
          untrack(() => {
            ticks += 1;
            suggest?.refresh();
            const counted = made.storage.characterCount;
            if (counted) {
              oncount?.({ words: counted.words(), characters: counted.characters() });
            }
          });
        });

        made.view.dom.addEventListener('keydown', keydown, true);

        setEditable = (value: boolean) => {
          if (!made.isDestroyed) made.setEditable(value);
        };
        setEditable(editable);

        const counted = made.storage.characterCount;
        if (counted) oncount?.({ words: counted.words(), characters: counted.characters() });

        let fromServer = false;
        let fromBrowser = false;
        const seed = () => {
          if (made.isDestroyed) return;
          const decision = seedDecision({
            fromServer,
            fromBrowser,
            empty: made.isEmpty,
            content
          });
          if (decision === 'wait') return;
          if (decision === 'seed') {
            try {
              made.commands.setContent(content as never, { emitUpdate: false });
            } catch (error) {
              unreadable = error instanceof Error ? error.message : String(error);
              setEditable?.(false);
            }
          }
          synced = true;
          held = 0;
        };

        local.on('synced', () => {
          if (waiting) clearTimeout(waiting);
          waiting = null;
          fromBrowser = true;
          seed();
        });
        waiting = setTimeout(() => {
          waiting = null;
          fromBrowser = true;
          seed();
        }, STORAGE_WAIT);
        connection.on('synced', () => {
          fromServer = true;
          seed();
        });
      } catch (error) {
        failure = error instanceof Error ? error.message : String(error);
        status = 'offline';
        console.error('The editor did not open', error);
      }
    })();

    return () => {
      cancelled = true;
      held = sheet?.offsetHeight ?? 0;
      editor?.view.dom.removeEventListener('keydown', keydown, true);
      editor?.destroy();
      provider?.destroy();
      if (waiting) clearTimeout(waiting);
      waiting = null;
      persistence?.destroy();
      editor = null;
      provider = null;
      persistence = null;
      setEditable = null;
      ready = null;
      suggest = null;
      synced = false;
      status = 'connecting';
      failure = null;
      unreadable = null;
      refused = false;
    };
  });

  function keydown(event: KeyboardEvent) {
    if (suggest?.keydown(event)) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if ((event.ctrlKey || event.metaKey) && event.key === 'f') {
      event.preventDefault();
      finding = true;
    }
  }

  function paste(event: ClipboardEvent): boolean {
    const made = editor;
    if (!made || !made.isEditable) return false;

    const file = event.clipboardData?.files?.[0];
    if (file) {
      event.preventDefault();
      void uploadAndInsert(made, pageId, kindOf(file), file).catch(fail);
      return true;
    }

    const pasted = (event.clipboardData?.getData('text/plain') ?? '').trim();
    if (!EXTERNAL_ADDRESS.test(pasted) || !made.state.selection.empty) return false;

    event.preventDefault();
    void insertImageFromUrl(made, pageId, pasted)
      .then((outcome) => {
        if (outcome === 'not-an-image') made.chain().focus().insertContent(pasted).run();
      })
      .catch(fail);
    return true;
  }

  function drop(event: DragEvent): boolean {
    const made = editor;
    const file = event.dataTransfer?.files?.[0];
    if (!made || !made.isEditable || !file) return false;
    event.preventDefault();
    void uploadAndInsert(made, pageId, kindOf(file), file).catch(fail);
    return true;
  }

  function openLink() {
    const made = editor;
    if (!made || !selection) return;
    const href = made.getAttributes('link').href;
    linking = {
      left: selection.left,
      rtl: selection.rtl,
      bottom: selection.bottom,
      existing: typeof href === 'string' ? href : null
    };
  }

  $effect(() => {
    const wanted = editable;
    setEditable?.(wanted);
  });
</script>

{#snippet action(
  Icon: ComponentType,
  label: string,
  name: string | null,
  run: () => void,
  attributes?: Record<string, unknown>
)}
  {@const active = readActive(ticks, name, attributes)}
  <button
    class="flex h-7 w-7 items-center justify-center rounded text-text-muted hover:bg-surface-hover hover:text-text"
    class:bg-surface-active={active}
    class:text-text={active}
    type="button"
    title={label}
    aria-label={label}
    aria-pressed={active}
    onclick={run}
  >
    <Icon size={17} stroke={1.7} />
  </button>
{/snippet}

<div class="relative" data-component="EditorFrame">
  {#if editable && toolbar}
    <div
      data-component="EditorToolbar"
      class="mb-3 flex flex-wrap items-center gap-0.5 border-b border-border pb-2"
      class:opacity-50={!synced && status === 'offline'}
      inert={!ready || !synced}
    >
      {@render action(IconArrowBackUp, t('Undo'), null, () => ready?.chain().focus().undo().run())}
      {@render action(IconArrowForwardUp, t('Redo'), null, () =>
        ready?.chain().focus().redo().run()
      )}

      <span class="mx-1 h-5 w-px bg-border"></span>

      {@render action(IconBold, t('Bold'), 'bold', () => ready?.chain().focus().toggleBold().run())}
      {@render action(IconItalic, t('Italic'), 'italic', () =>
        ready?.chain().focus().toggleItalic().run()
      )}
      {@render action(IconStrikethrough, t('Strike'), 'strike', () =>
        ready?.chain().focus().toggleStrike().run()
      )}
      {@render action(IconCode, t('Code'), 'code', () => ready?.chain().focus().toggleCode().run())}

      <span class="mx-1 h-5 w-px bg-border"></span>

      {@render action(
        IconH1,
        t('Heading 1'),
        'heading',
        () => ready?.chain().focus().toggleHeading({ level: 1 }).run(),
        { level: 1 }
      )}
      {@render action(
        IconH2,
        t('Heading 2'),
        'heading',
        () => ready?.chain().focus().toggleHeading({ level: 2 }).run(),
        { level: 2 }
      )}
      {@render action(
        IconH3,
        t('Heading 3'),
        'heading',
        () => ready?.chain().focus().toggleHeading({ level: 3 }).run(),
        { level: 3 }
      )}

      <span class="mx-1 h-5 w-px bg-border"></span>

      {@render action(IconList, t('Bullet list'), 'bulletList', () =>
        ready?.chain().focus().toggleBulletList().run()
      )}
      {@render action(IconListNumbers, t('Numbered list'), 'orderedList', () =>
        ready?.chain().focus().toggleOrderedList().run()
      )}
      {@render action(IconListCheck, t('To-do list'), 'taskList', () =>
        ready?.chain().focus().toggleTaskList().run()
      )}

      <span class="mx-1 h-5 w-px bg-border"></span>

      {@render action(IconBlockquote, t('Quote'), 'blockquote', () =>
        ready?.chain().focus().toggleBlockquote().run()
      )}
      {@render action(IconSourceCode, t('Code block'), 'codeBlock', () =>
        ready?.chain().focus().toggleCodeBlock().run()
      )}
      {@render action(IconMinus, t('Divider'), 'horizontalRule', () =>
        ready?.chain().focus().setHorizontalRule().run()
      )}

      <span class="mx-1 h-5 w-px bg-border"></span>

      <button
        class="flex h-7 w-7 items-center justify-center rounded text-text-muted hover:bg-surface-hover hover:text-text"
        type="button"
        title={t('Insert block')}
        aria-label={t('Insert block')}
        onclick={(event) => {
          const box = event.currentTarget.getBoundingClientRect();
          const rtl = runsLeft(event.currentTarget);
          inserting = { left: rtl ? box.right : box.left, rtl, top: box.top, bottom: box.bottom };
        }}
      >
        <IconPlus size={17} stroke={1.7} />
      </button>
      {@render action(IconSearch, t('Find and replace'), null, () => (finding = !finding))}
      {@render action(IconListTree, t('Table of contents'), null, () => (toc = !toc))}
      {#if generative}
        {@render action(IconSparkles, t('Ask AI'), null, () => (asking = !asking))}
      {/if}
    </div>
  {/if}

  {#if failure}
    <p class="mb-2 text-sm text-danger" role="alert">{failure}</p>
  {:else if refused}
    <ConnectionRefused />
  {:else if unreadable}
    <div
      data-component="UnreadableDocument"
      class="mb-3 rounded-md border border-border bg-surface-raised p-4"
      role="alert"
    >
      <p class="text-sm font-medium text-danger">
        {t('Some blocks on this page cannot be displayed by this version.')}
      </p>
      <p class="mt-1 text-sm text-text-muted">
        {t('The page is shown as text and cannot be edited. Its content is unchanged.')}
      </p>
    </div>
  {:else if status === 'offline'}
    <p class="mb-2 text-sm text-text-muted">{t('No connection to the editor. Trying again...')}</p>
  {:else if status !== 'ready'}
    <p class="absolute -top-5 end-0 text-xs text-text-muted">{t('Loading...')}</p>
  {/if}

  {#if unreadable}
    <div class="tessera-doc mb-4">
      {#each plainText(content) as line, at (at)}
        <p dir="auto">{line}</p>
      {:else}
        <p class="text-sm text-text-muted">{t('This page is empty')}</p>
      {/each}
    </div>
  {/if}

  {#if ready && editable && synced}
    {#if finding}
      <FindReplace editor={ready} tick={ticks} onclose={() => (finding = false)} />
    {/if}
    {#if toc}
      <Toc editor={ready} tick={ticks} />
    {/if}
    {#if asking && generative}
      <AskAi editor={ready} onclose={() => (asking = false)} />
    {/if}
    {#if inTable}
      <TableMenu editor={ready} />
    {/if}
  {/if}

  <div bind:this={sheet} style:min-height={held ? `${held}px` : null}>
    {#if !synced && !unreadable}
      <DocumentView {content} onready={() => (held = 0)} />
    {/if}
    <div bind:this={host} hidden={!synced}></div>
  </div>

  {#if ready && editable && empty}
    <EmptyStart {pageId} onfailure={(message) => (failure = message)} />
  {/if}

  {#if ready && editable && synced}
    <DragHandle editor={ready} oninsert={(at) => (inserting = at)} />

    {#if selection && !linking && !commenting}
      <BubbleMenu
        editor={ready}
        tick={ticks}
        at={selection}
        onlink={openLink}
        oncomment={() =>
          selection &&
          (commenting = {
            left: selection.left,
            rtl: selection.rtl,
            bottom: selection.bottom
          })}
      />
    {/if}

    {#if commenting}
      <CommentBox
        editor={ready}
        {pageId}
        {spaceId}
        {userId}
        at={commenting}
        onclose={() => (commenting = null)}
      />
    {/if}

    {#if linking}
      <LinkPanel
        editor={ready}
        at={linking}
        existing={linking.existing}
        onclose={() => (linking = null)}
      />
    {/if}

    {#if inserting}
      <InsertMenu
        editor={ready}
        {pageId}
        at={inserting}
        {fail}
        onclose={() => (inserting = null)}
      />
    {/if}

    {#if suggest?.open}
      <SuggestMenu
        items={suggest.items}
        index={suggest.index}
        at={suggest.at}
        loading={suggest.loading}
        empty={suggest.empty}
        onpick={(_item, at) => suggest?.pick(at)}
        onhover={(at) => suggest?.hover(at)}
      />
    {/if}
  {/if}
</div>
