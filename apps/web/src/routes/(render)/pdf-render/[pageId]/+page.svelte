<script lang="ts">
  import PageBody from '$lib/components/page/PageBody.svelte';
  import { headings } from '$lib/features/page/document';
  import { locale } from '$lib/stores/i18n.svelte';
  import { printSheet } from '$lib/stores/print.svelte';
  import type { PageData } from './$types';

  type Props = { data: PageData };
  const { data }: Props = $props();

  const t = $derived(locale.t);

  $effect(() => {
    printSheet.active = true;
    return () => {
      printSheet.active = false;
    };
  });

  const contents = $derived(
    data.pages.map((one) => ({
      title: one.title ?? '',
      chapters: headings(one.content)
    }))
  );

  const withContents = $derived(
    data.pages.length > 1 || contents.reduce((count, one) => count + one.chapters.length, 0) > 1
  );

  let painted = $state(0);

  let impatient = $state(false);

  $effect(() => {
    const timer = setTimeout(() => (impatient = true), 15000);
    return () => clearTimeout(timer);
  });

  const ready = $derived(data.pages.length === 0 || painted >= data.pages.length || impatient);

  const cut = $derived((data.totalPages ?? data.pages.length) > data.pages.length);
</script>

<svelte:head>
  <title>{data.pages[0]?.title ?? 'Tessera'}</title>
</svelte:head>

<div
  data-pdf-ready={ready ? 'true' : undefined}
  data-route="pdf-render"
  class="mx-auto max-w-3xl p-6 text-black"
>
  {#if cut}
    <p data-component="PrintCutNote" class="mb-6 border-s-2 border-black ps-3 text-sm">
      {t(
        'This document contains {{included}} of {{total}} pages. The rest did not fit into one export.',
        {
          included: data.pages.length,
          total: data.totalPages ?? data.pages.length
        }
      )}
    </p>
  {/if}

  {#if withContents}
    <section data-component="PrintToc" class="break-after-page">
      <h1 class="mb-4 text-2xl font-semibold">{t('Table of contents')}</h1>
      <ul class="space-y-1 text-sm">
        {#each contents as one, index (index)}
          {#if data.pages.length > 1}
            <li class="font-medium">{one.title || t('Untitled')}</li>
          {/if}
          {#each one.chapters as chapter, level (level)}
            <li
              style:padding-inline-start="{(Math.min(chapter.level, 4) -
                (data.pages.length > 1 ? 0 : 1)) *
                12}px"
            >
              {chapter.text}
            </li>
          {/each}
        {/each}
      </ul>
    </section>
  {/if}

  {#each data.pages as one, index (one.pageId)}
    <article class:break-before-page={index > 0 || withContents}>
      <h1 class="mb-4 text-3xl font-semibold" dir="auto">{one.title ?? ''}</h1>
      <PageBody content={one.content} onready={() => (painted += 1)} />
    </article>
  {/each}
</div>

<style>
  .break-before-page {
    break-before: page;
  }

  .break-after-page {
    break-after: page;
  }
</style>
