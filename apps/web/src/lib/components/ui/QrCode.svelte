<script lang="ts">
  import qrcode from 'qrcode-generator';

  type Props = {
    value: string;
    label: string;
    size?: number;
  };
  const { value, label, size = 176 }: Props = $props();

  const svg = $derived.by(() => {
    if (!value) return '';
    const code = qrcode(0, 'M');
    code.addData(value);
    code.make();
    return code.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
  });
</script>

<div
  data-component="QrCode"
  class="inline-block rounded bg-white p-2"
  style="width: {size}px"
  role="img"
  aria-label={label}
>
  {@html svg}
</div>
