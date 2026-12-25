<script lang="ts">
  import { locale } from '$lib/stores/i18n.svelte';

  const t = $derived(locale.t);
</script>

<p class="text-sm text-text-muted">{t('Loading...')}</p>
