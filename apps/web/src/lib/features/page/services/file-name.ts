export function fileNameOf(disposition: string | null, fallback: string): string {
  if (!disposition) return fallback;

  const utf8 = /filename\*=UTF-8''([^;]+)/i.exec(disposition);
  if (utf8) {
    try {
      return decodeURIComponent(utf8[1].trim());
    } catch {
      return fallback;
    }
  }

  const plain = /filename="([^"]*)"/i.exec(disposition);
  if (!plain?.[1]) return fallback;
  try {
    return decodeURIComponent(plain[1]);
  } catch {
    return plain[1];
  }
}
