export type WithSpace = Record<string, unknown> | null | undefined;

export function openSpaceSlug(
  params: Record<string, string | undefined>,
  data: WithSpace
): string | null {
  const space = data?.space as { slug?: string } | null | undefined;
  return params.spaceSlug ?? space?.slug ?? null;
}
