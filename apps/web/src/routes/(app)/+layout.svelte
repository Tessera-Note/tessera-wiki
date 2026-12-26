<script lang="ts">
  import { untrack } from 'svelte';
  import { goto, invalidateAll } from '$app/navigation';
  import { page } from '$app/state';
  import {
    IconAdjustments,
    IconBell,
    IconCertificate,
    IconHistory,
    IconKey,
    IconLock,
    IconLogout,
    IconMenu2,
    IconMoon,
    IconPencil,
    IconSettings,
    IconShieldCheck,
    IconShieldLock,
    IconSparkles,
    IconStarFilled,
    IconSun,
    IconTrash,
    IconUser,
    IconUsers,
    IconUsersGroup,
    IconWorld,
    IconX
  } from '@tabler/icons-svelte';
  import IconButton from '$lib/components/ui/IconButton.svelte';
  import { onRealtime } from '$lib/features/realtime/socket';
  import PageTree from '$lib/components/page/PageTree.svelte';
  import { imageUrl } from '$lib/features/page/services/images';
  import QuickSearch from '$lib/components/search/QuickSearch.svelte';
  import { errorText } from '$lib/api/failure';
  import Confirm from '$lib/components/ui/Confirm.svelte';
  import { chatDate, groupChatsByAge } from '$lib/features/ai/grouping';
  import {
    deleteChat,
    listChats,
    renameChat,
    searchChats,
    type Chat
  } from '$lib/features/ai/services/chat';
  import { logout } from '$lib/features/auth/services/auth';
  import { openSpaceSlug } from '$lib/features/space/open';
  import { favoritesFirst } from '$lib/features/space/ordering';
  import { locale } from '$lib/stores/i18n.svelte';
  import { expiresSoon, graceText, isLocked } from '$lib/features/workspace/services/license';
  import { theme } from '$lib/stores/theme.svelte';
  import type { Snippet } from 'svelte';
  import type { LayoutData } from './$types';

  type Props = { data: LayoutData; children: Snippet };
  const { data, children }: Props = $props();

  const t = $derived(locale.t);

  const workspaceLogo = $derived(imageUrl('workspace-icon', data.session?.workspace.logo));

  const inSettings = $derived(page.url.pathname.startsWith('/settings'));
  const inChat = $derived(page.url.pathname.startsWith('/ai'));

  const isAdmin = $derived(
    data.session?.user.role === 'admin' || data.session?.user.role === 'owner'
  );

  const licenseNotice = $derived.by(() => {
    const license = data.license;
    if (!license || isLocked(license) || page.url.pathname === '/settings/license') return null;
    if (license.overSeats)
      return t(
        'The active members exceed the license, so the wiki is read-only. Deactivate members or install a larger license'
      );
    if (!isAdmin) return null;
    const grace = graceText(license, t);
    if (grace) return grace;
    const end = expiresSoon(license);
    return end
      ? t('The license expires on {{date}}', {
          date: new Intl.DateTimeFormat(locale.current, { dateStyle: 'medium' }).format(
            new Date(end)
          )
        })
      : null;
  });

  const settingsGroups = $derived([
    {
      title: t('Account'),
      items: [
        { href: '/settings/account', label: t('My Profile'), icon: IconUser },
        { href: '/settings/preferences', label: t('Reading'), icon: IconAdjustments },
        { href: '/settings/security', label: t('2-step verification'), icon: IconShieldLock },
        { href: '/settings/api-keys', label: t('API keys'), icon: IconKey }
      ]
    },
    {
      title: t('Workspace'),
      items: [
        { href: '/settings/members', label: t('Members'), icon: IconUsers },
        { href: '/settings/groups', label: t('Groups'), icon: IconUsersGroup },
        ...(isAdmin
          ? [{ href: '/settings/sso', label: t('Single sign-on (SSO)'), icon: IconLock }]
          : []),
        { href: '/settings/workspace', label: t('Workspace settings'), icon: IconSettings },
        { href: '/settings/ai', label: t('AI'), icon: IconSparkles },
        { href: '/settings/sharing', label: t('Public sharing'), icon: IconWorld },
        { href: '/settings/verifications', label: t('Page verification'), icon: IconShieldCheck },
        { href: '/settings/audit', label: t('Audit log'), icon: IconHistory }
      ]
    },
    {
      title: t('System'),
      items: [{ href: '/settings/license', label: t('License'), icon: IconCertificate }]
    }
  ]);

  const favoriteSpaceIds = $derived(new Set(data.favoriteSpaces.map((one) => one.spaceId)));
  const sidebarSpaces = $derived(favoritesFirst(data.spaces, favoriteSpaceIds));

  const openSpace = $derived(openSpaceSlug(page.params, page.data));

  let more = $state<Chat[]>([]);
  let cursor = $state<string | null>(null);
  let renaming = $state<string | null>(null);
  let newTitle = $state('');
  let chatFailure = $state<string | null>(null);

  let chatQuery = $state('');
  let found = $state<Chat[] | null>(null);

  const chats = $derived(found ?? [...data.chats.items, ...more]);
  const chatGroups = $derived(groupChatsByAge(chats, t));
  const searching = $derived(chatQuery.trim().length > 0);

  $effect(() => {
    const query = chatQuery.trim();
    if (!query) {
      found = null;
      return;
    }

    const timer = setTimeout(async () => {
      try {
        found = await searchChats(query);
        chatFailure = null;
      } catch (error) {
        chatFailure = errorText(error, t);
      }
    }, 300);
    return () => clearTimeout(timer);
  });

  $effect(() => {
    return onRealtime((event) => {
      if (event.operation !== 'notification') return;
      void invalidateAll();
    });
  });

  $effect(() => {
    data.chats;
    more = [];
    cursor = data.chats.nextCursor;
  });

  async function loadMoreChats() {
    if (!cursor) return;
    try {
      const next = await listChats(cursor);
      more = [...more, ...next.items];
      cursor = next.nextCursor;
      chatFailure = null;
    } catch (error) {
      chatFailure = errorText(error, t);
    }
  }

  async function renameCurrent(chatId: string) {
    const title = newTitle.trim();
    if (!title) return;
    try {
      await renameChat(chatId, title);
      renaming = null;
      newTitle = '';
      chatFailure = null;
      await invalidateAll();
    } catch (error) {
      chatFailure = errorText(error, t);
    }
  }

  async function dropChat(chatId: string) {
    try {
      await deleteChat(chatId);
      chatFailure = null;
      if (page.params.chatId === chatId) await goto('/ai');
      else await invalidateAll();
    } catch (error) {
      chatFailure = errorText(error, t);
    }
  }

  let quickOpen = $state(false);

  let sideOpen = $state(false);

  $effect(() => {
    void page.url.pathname;
    untrack(() => (sideOpen = false));
  });

  const shortcut = $derived.by(() => {
    if (typeof navigator === 'undefined') return 'Ctrl K';
    return /mac|iphone|ipad/i.test(navigator.platform || navigator.userAgent) ? '⌘ K' : 'Ctrl K';
  });

  $effect(() => {
    function onkeydown(event: KeyboardEvent) {
      if (event.key !== 'k' || !(event.metaKey || event.ctrlKey)) return;
      event.preventDefault();
      quickOpen = true;
    }
    window.addEventListener('keydown', onkeydown);
    return () => window.removeEventListener('keydown', onkeydown);
  });

  async function signOut() {
    await logout();
    await invalidateAll();
    await goto('/login');
  }
</script>

<div data-section="app" class="min-h-screen bg-surface text-text">
  <header
    data-component="AppHeader"
    data-page-header
    class="fixed inset-x-0 top-0 z-20 flex h-header items-center justify-between gap-4 border-b border-border bg-surface-muted px-4"
  >
    <span class="lg:hidden">
      <IconButton
        icon={sideOpen ? IconX : IconMenu2}
        label={t('Sidebar toggle')}
        onclick={() => (sideOpen = !sideOpen)}
      />
    </span>

    <a class="flex items-center gap-2 text-lg font-semibold" href="/home">
      {#if workspaceLogo}
        <img class="h-6 w-6 rounded object-cover" src={workspaceLogo} alt="" />
      {/if}
      Tessera
    </a>

    <button
      class="hidden h-8 flex-1 items-center justify-between rounded border border-border px-3 text-sm text-text-muted hover:bg-surface-hover sm:flex sm:max-w-md"
      type="button"
      onclick={() => (quickOpen = true)}
    >
      <span>{t('Search')}</span>
      <kbd class="rounded border border-border px-1 text-xs">{shortcut}</kbd>
    </button>

    <div class="flex shrink-0 items-center gap-1 text-sm">
      <a
        class="flex items-center gap-1 rounded px-2 py-1.5 font-medium text-text-muted hover:bg-surface-hover md:px-3"
        href="/notifications"
        title={t('Notifications')}
      >
        <IconBell class="md:hidden" size={18} stroke={1.7} aria-hidden="true" />
        <span class="max-md:sr-only">{t('Notifications')}</span>
        {#if data.unread > 0}
          <span class="rounded-full bg-accent px-1.5 text-xs text-accent-text">{data.unread}</span>
        {/if}
      </a>
      <button
        class="rounded px-2 py-1.5 font-medium text-text-muted hover:bg-surface-hover md:px-3"
        title={theme.current === 'dark' ? t('Light mode') : t('Dark mode')}
        onclick={() => theme.toggle()}
      >
        {#if theme.current === 'dark'}
          <IconSun class="md:hidden" size={18} stroke={1.7} aria-hidden="true" />
        {:else}
          <IconMoon class="md:hidden" size={18} stroke={1.7} aria-hidden="true" />
        {/if}
        <span class="max-md:sr-only">
          {theme.current === 'dark' ? t('Light mode') : t('Dark mode')}
        </span>
      </button>
      <button
        class="rounded px-2 py-1.5 font-medium text-text-muted hover:bg-surface-hover md:px-3"
        title={t('Logout')}
        onclick={signOut}
      >
        <IconLogout class="md:hidden rtl:-scale-x-100" size={18} stroke={1.7} aria-hidden="true" />
        <span class="max-md:sr-only">{t('Logout')}</span>
      </button>
    </div>
  </header>

  <aside
    data-component="AppSidebar"
    class="fixed bottom-0 start-0 top-header z-30 w-sidebar overflow-y-auto bg-surface-muted p-4 transition-transform lg:translate-x-0"
    class:-translate-x-full={!sideOpen}
    class:max-lg:rtl:translate-x-full={!sideOpen}
  >
    {#if inSettings}
      <nav data-component="SettingsNav" class="space-y-0.5">
        <a
          class="flex min-h-[30px] items-center rounded px-2.5 text-sm font-medium text-text-muted hover:bg-surface-hover hover:text-text"
          href="/home"
        >
          {t('Back')}
        </a>
        {#each settingsGroups as group (group.title)}
          <p class="px-2.5 pb-1 pt-3 text-xs font-semibold uppercase text-text-muted">
            {group.title}
          </p>
          {#each group.items as section (section.href)}
            <a
              class="flex min-h-[30px] items-center gap-2 rounded px-2.5 text-sm font-medium text-text-muted hover:bg-surface-hover hover:text-text"
              class:bg-surface-active={page.url.pathname === section.href}
              class:text-text={page.url.pathname === section.href}
              href={section.href}
            >
              <section.icon class="shrink-0" size={16} stroke={1.7} aria-hidden="true" />
              <span class="truncate">{section.label}</span>
            </a>
          {/each}
        {/each}
        {#if data.version?.currentVersion}
          <p class="px-2.5 pt-4 text-xs text-text-muted">v{data.version.currentVersion}</p>
        {/if}
      </nav>
    {:else if inChat}
      <nav data-component="ChatList" class="space-y-0.5">
        <a
          class="mb-2 flex min-h-[30px] items-center justify-center rounded border border-border text-sm font-medium hover:bg-surface-hover"
          href="/ai"
        >
          {t('New chat')}
        </a>

        <input
          class="mb-2 w-full rounded border border-border-input bg-surface px-2.5 py-1 text-sm text-text outline-none focus:border-accent"
          type="search"
          placeholder={t('Search chats')}
          bind:value={chatQuery}
        />

        {#if chatFailure}
          <p class="px-2.5 text-xs text-danger" role="alert">{chatFailure}</p>
        {/if}

        {#each chatGroups as group (group.key)}
          <p class="px-2.5 pb-1 pt-3 text-xs font-medium uppercase tracking-wide text-text-muted">
            {group.label}
          </p>
          {#each group.chats as chat (chat.id)}
            {#if renaming === chat.id}
              <div class="flex items-center gap-1 px-1">
                <input
                  class="min-w-0 flex-1 rounded border border-border-input bg-surface px-2 py-1 text-sm text-text outline-none focus:border-accent"
                  bind:value={newTitle}
                  onkeydown={(event) => {
                    if (event.key === 'Enter') renameCurrent(chat.id);
                    if (event.key === 'Escape') renaming = null;
                  }}
                />
                <button
                  class="rounded px-1.5 py-1 text-xs text-text-muted hover:bg-surface-hover"
                  onclick={() => renameCurrent(chat.id)}
                >
                  {t('Save')}
                </button>
              </div>
            {:else}
              <div
                class="group flex min-h-[30px] items-center rounded pe-1 hover:bg-surface-hover"
                class:bg-surface-active={page.params.chatId === chat.id}
              >
                <a
                  class="min-w-0 flex-1 truncate px-2.5 text-sm text-text-muted hover:text-text"
                  class:text-text={page.params.chatId === chat.id}
                  href="/ai/{chat.id}"
                >
                  {chat.title ?? t('Untitled chat')}
                </a>
                <span class="shrink-0 px-1 text-[11px] text-text-muted group-hover:hidden">
                  {chatDate(chat.updatedAt, locale.current)}
                </span>
                <span class="hidden shrink-0 items-center gap-0.5 group-hover:flex">
                  <button
                    class="flex h-6 w-6 items-center justify-center rounded text-text-muted hover:bg-surface-hover hover:text-text"
                    type="button"
                    title={t('Rename')}
                    aria-label={t('Rename')}
                    onclick={() => {
                      renaming = chat.id;
                      newTitle = chat.title ?? '';
                    }}
                  >
                    <IconPencil size={15} stroke={1.8} />
                  </button>
                  <Confirm
                    label={t('Delete')}
                    question={t('There is no way to undo this.')}
                    icon={IconTrash}
                    onconfirm={() => dropChat(chat.id)}
                  />
                </span>
              </div>
            {/if}
          {/each}
        {:else}
          <p class="px-2.5 text-sm text-text-muted">{t('No chats found')}</p>
        {/each}

        {#if cursor && !searching}
          <button
            class="flex min-h-[30px] w-full items-center justify-center rounded text-sm text-text-muted hover:bg-surface-hover"
            onclick={loadMoreChats}
          >
            {t('Load more')}
          </button>
        {/if}
      </nav>
    {:else}
      <nav data-component="SpaceList" class="space-y-0.5">
        <a
          class="block px-2.5 pb-1 text-xs font-medium uppercase tracking-wide text-text-muted hover:underline"
          href="/spaces"
        >
          {t('Spaces')}
        </a>
        {#each sidebarSpaces as space (space.id)}
          <a
            class="flex min-h-[30px] items-center gap-1.5 rounded px-2.5 text-sm font-medium text-text-muted hover:bg-surface-hover hover:text-text"
            class:bg-surface-active={openSpace === space.slug}
            class:text-text={openSpace === space.slug}
            href="/s/{space.slug}"
          >
            <span class="truncate">{space.name ?? space.slug}</span>
            {#if favoriteSpaceIds.has(space.id)}
              <IconStarFilled class="shrink-0 text-accent" size={12} aria-hidden="true" />
            {/if}
          </a>
          {#if openSpace === space.slug}
            <PageTree spaceId={space.id} spaceSlug={space.slug} />
            <a
              class="flex min-h-[30px] items-center rounded px-2.5 text-xs text-text-muted hover:bg-surface-hover hover:text-text"
              href="/s/{space.slug}/settings"
            >
              {t('Space settings')}
            </a>
          {/if}
        {:else}
          <p class="px-2.5 text-sm text-text-muted">{t('No spaces found')}</p>
        {/each}
      </nav>
    {/if}

    {#if !inSettings && !inChat}
      <nav class="mt-4 space-y-0.5 border-t border-border pt-4">
        {#each [['/search', t('Search')], ['/favorites', t('Favorites')], ['/templates', t('Templates')], ['/ai', t('AI Chat')], ['/settings/account', t('Settings')]] as [href, title] (href)}
          <a
            class="flex min-h-[30px] items-center rounded px-2.5 text-sm font-medium text-text-muted hover:bg-surface-hover hover:text-text"
            class:bg-surface-active={page.url.pathname.startsWith(href)}
            class:text-text={page.url.pathname.startsWith(href)}
            {href}
          >
            {title}
          </a>
        {/each}
      </nav>
    {/if}

    <p class="mt-4 truncate border-t border-border px-2.5 pt-4 text-xs text-text-muted">
      {data.session?.user.email}
    </p>
  </aside>

  <QuickSearch spaces={data.spaces} open={quickOpen} onclose={() => (quickOpen = false)} />

  {#if sideOpen}
    <button
      class="fixed inset-0 top-header z-20 bg-black/30 lg:hidden"
      type="button"
      aria-label={t('Close')}
      onclick={() => (sideOpen = false)}
    ></button>
  {/if}

  <main class="min-w-0 pt-header lg:ms-sidebar">
    <div class={inSettings ? 'mx-auto max-w-[900px] p-4 pb-20' : 'p-4'}>
      {#if licenseNotice}
        <p
          data-component="LicenseNotice"
          class="mb-4 rounded-md border border-border bg-surface-raised px-4 py-2 text-sm"
          role="status"
        >
          {licenseNotice}
          <a class="ms-2 font-medium text-accent hover:underline" href="/settings/license">
            {t('License')}
          </a>
        </p>
      {/if}
      {@render children()}
    </div>
  </main>
</div>
