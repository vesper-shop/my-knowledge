import { MAX_TAGS, tagSchema } from "./schema";

export function canonicalizeTags(
  tags: readonly string[],
  existingTags: readonly string[] = [],
): string[] {
  if (tags.length > MAX_TAGS) throw new Error(`An article may have at most ${MAX_TAGS} tags`);

  const existing = new Map(existingTags.map((tag) => [tag.toLocaleLowerCase("en-US"), tag]));
  const canonical = new Map<string, string>();

  for (const tag of tags) {
    if (!tagSchema.safeParse(tag).success) throw new Error(`Invalid tag: ${tag}`);
    const key = tag.toLocaleLowerCase("en-US");
    const existingTag = existing.get(key);
    const currentTag = canonical.get(key);
    canonical.set(key, existingTag || currentTag || tag);
  }

  return [...canonical.values()];
}

export function isDailyArticle(tags: readonly string[]): boolean {
  return tags.some((tag) => {
    const normalized = tag.toLocaleLowerCase("en-US");
    return normalized === "daily" || normalized.startsWith("daily/");
  });
}
