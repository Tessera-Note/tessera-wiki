<script lang="ts">
  import { invalidateAll } from '$app/navigation';
  import { IconStar, IconStarFilled } from '@tabler/icons-svelte';
  import IconButton from '$lib/components/ui/IconButton.svelte';
  import { errorText } from '$lib/api/failure';
  import { addFavoriteSpace, removeFavoriteSpace } from '$lib/features/page/services/favorites';
  import { locale } from '$lib/stores/i18n.svelte';

  type Props = {
    spaceId: string;
    name: string;
    favorited: boolean;
    onfailure?: (message: string) => void;
  };
  const { spaceId, name, favorited, onfailure }: Props = $props();

  const t = $derived(locale.t);

  let busy = $state(false);

  const label = $derived(
    favorited
      ? t('Remove {{name}} from favorites', { name })
      : t('Add {{name}} to favorites', { name })
  );

  async function toggle() {
    busy = true;
    try {
      await (favorited ? removeFavoriteSpace(spaceId) : addFavoriteSpace(spaceId));
      await invalidateAll();
    } catch (error) {
      onfailure?.(errorText(error, t));
    } finally {
      busy = false;
    }
  }
</script>

<IconButton
  icon={favorited ? IconStarFilled : IconStar}
  {label}
  active={favorited}
  disabled={busy}
  onclick={toggle}
/>
