<script lang="ts">
  import { asList, cellText, errorKey, shownChoices, type CellContext } from '../cells';
  import { COMPUTED_TYPES, type PropertyType } from '../types';
  import { locale } from '$lib/stores/i18n.svelte';
  import { attachmentUrl, uploadPageFile } from '$lib/features/page/services/attachments';
  import type { BaseProperty } from '../services/bases';

  type Props = {
    property: BaseProperty;
    value: unknown;
    context: CellContext;
    editable: boolean;
    people: { id: string; name: string | null }[];
    pageId: string;
    onwrite: (value: unknown) => void;
    onfail?: ((error: unknown) => void) | null;
  };
  const {
    property,
    value,
    context,
    editable,
    people,
    pageId,
    onwrite,
    onfail = null
  }: Props = $props();

  const t = $derived(locale.t);
  const type = $derived(property.type as PropertyType);
  const computed = $derived(COMPUTED_TYPES.includes(type));
  const choices = $derived(shownChoices(property.typeOptions));
  const shown = $derived(cellText(value, type, property.typeOptions, context));
  const failed = $derived(errorKey(value));

  const manyPeople = $derived(
    Boolean((property.typeOptions as { allowMultiple?: boolean } | null)?.allowMultiple)
  );

  const withTime = $derived(
    Boolean((property.typeOptions as { includeTime?: boolean } | null)?.includeTime)
  );

  const dateValue = $derived.by(() => {
    if (typeof value !== 'string') return '';
    return withTime ? value.slice(0, 16).replace(' ', 'T') : value.slice(0, 10);
  });

  const files = $derived.by(() => {
    if (!Array.isArray(value)) return [] as { id: string; name: string; url: string }[];
    return value
      .filter((one): one is Record<string, unknown> => Boolean(one) && typeof one === 'object')
      .map((one) => ({
        id: String(one.id ?? ''),
        name: String(one.name ?? one.id ?? ''),
        url: String(one.url ?? '')
      }))
      .filter((one) => one.id);
  });

  let uploading = $state(false);

  async function attach(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    uploading = true;
    try {
      const saved = await uploadPageFile(file, pageId);
      onwrite([
        ...files,
        { id: saved.id, name: saved.fileName ?? file.name, url: attachmentUrl(saved) }
      ]);
    } catch (error) {
      onfail?.(error);
    } finally {
      uploading = false;
      input.value = '';
    }
  }

  function write(raw: string) {
    onwrite(raw.trim() === '' ? null : raw);
  }

  function writeNumber(raw: string) {
    if (raw.trim() === '') {
      onwrite(null);
      return;
    }
    const made = Number(raw);
    onwrite(Number.isFinite(made) ? made : null);
  }

  function toggleMany(id: string) {
    const current = asList(value);
    const next = current.includes(id) ? current.filter((one) => one !== id) : [...current, id];
    onwrite(next.length === 0 ? null : next);
  }

  const field =
    'w-full rounded border border-transparent bg-transparent px-2 py-1 hover:border-border focus:border-border disabled:opacity-70';
</script>

{#if (!editable || computed) && type === 'checkbox'}
  <input type="checkbox" checked={value === true} disabled aria-label={property.name} />
{:else if failed}
  <span class="block px-2 py-1 text-danger" title={t(failed)}>{t(failed)}</span>
{:else if !editable || computed}
  <span class="block px-2 py-1 text-text-muted">{shown || '—'}</span>
{:else if type === 'checkbox'}
  <input
    type="checkbox"
    checked={value === true}
    aria-label={property.name}
    onchange={(event) => onwrite((event.currentTarget as HTMLInputElement).checked)}
  />
{:else if type === 'select' || type === 'status'}
  <select
    class={field}
    value={typeof value === 'string' ? value : ''}
    aria-label={property.name}
    onchange={(event) => {
      const picked = (event.currentTarget as HTMLSelectElement).value;
      onwrite(picked === '' ? null : picked);
    }}
  >
    <option value="">—</option>
    {#each choices as choice (choice.id)}
      <option value={choice.id}>{choice.name}</option>
    {/each}
  </select>
{:else if type === 'multiSelect'}
  <div class="flex flex-wrap gap-1 px-1 py-1">
    {#each choices as choice (choice.id)}
      {@const picked = asList(value).includes(choice.id)}
      <button
        class="rounded border px-2 py-0.5 text-xs"
        class:border-accent={picked}
        class:text-accent={picked}
        class:border-border={!picked}
        class:text-text-muted={!picked}
        type="button"
        aria-pressed={picked}
        onclick={() => toggleMany(choice.id)}
      >
        {choice.name}
      </button>
    {:else}
      <span class="px-1 text-text-muted">{t('No options yet')}</span>
    {/each}
  </div>
{:else if type === 'person'}
  <select
    class={field}
    multiple={manyPeople}
    size={manyPeople ? 3 : undefined}
    value={manyPeople ? asList(value) : typeof value === 'string' ? value : ''}
    aria-label={property.name}
    onchange={(event) => {
      const control = event.currentTarget as HTMLSelectElement;
      if (manyPeople) {
        const picked = Array.from(control.selectedOptions).map((one) => one.value);
        onwrite(picked.length ? picked : null);
        return;
      }
      onwrite(control.value === '' ? null : control.value);
    }}
  >
    {#if !manyPeople}<option value="">—</option>{/if}
    {#each people as one (one.id)}
      <option value={one.id}>{one.name ?? one.id}</option>
    {/each}
  </select>
{:else if type === 'date'}
  <input
    class={field}
    type={withTime ? 'datetime-local' : 'date'}
    value={dateValue}
    aria-label={property.name}
    onchange={(event) => write((event.currentTarget as HTMLInputElement).value)}
  />
{:else if type === 'number'}
  <input
    class={field}
    type="number"
    value={value === null || value === undefined ? '' : String(value)}
    aria-label={property.name}
    onchange={(event) => writeNumber((event.currentTarget as HTMLInputElement).value)}
  />
{:else if type === 'file'}
  <div class="flex flex-wrap items-center gap-2">
    {#each files as one (one.id)}
      <span class="flex items-center gap-1 rounded bg-surface-muted px-1.5 py-0.5 text-xs">
        <a class="hover:underline" href={one.url} target="_blank" rel="noopener">{one.name}</a>
        {#if editable}
          <button
            class="text-text-muted hover:text-danger"
            type="button"
            aria-label={t('Remove')}
            onclick={() => onwrite(files.filter((other) => other.id !== one.id))}
          >
            ×
          </button>
        {/if}
      </span>
    {/each}
    {#if editable}
      <label class="cursor-pointer text-xs text-text-muted hover:text-text">
        {uploading ? t('Loading...') : t('Add')}
        <input class="hidden" type="file" onchange={attach} />
      </label>
    {/if}
  </div>
{:else if type === 'longText'}
  <textarea
    class="{field} min-h-16"
    value={typeof value === 'string' ? value : ''}
    aria-label={property.name}
    onchange={(event) => write((event.currentTarget as HTMLTextAreaElement).value)}
  ></textarea>
{:else if type === 'page'}
  <input
    class={field}
    value={typeof value === 'string' ? value : ''}
    placeholder={shown}
    aria-label={property.name}
    onchange={(event) => write((event.currentTarget as HTMLInputElement).value)}
  />
{:else}
  <input
    class={field}
    type={type === 'url' ? 'url' : type === 'email' ? 'email' : 'text'}
    value={typeof value === 'string' ? value : shown}
    aria-label={property.name}
    onchange={(event) => write((event.currentTarget as HTMLInputElement).value)}
  />
{/if}
