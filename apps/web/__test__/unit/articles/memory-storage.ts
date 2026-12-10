type Stored = { body: string; etag: string; contentHash: string };
type Condition = { etagMatches: string } | { etagDoesNotMatch: string };

function createMemoryStorage() {
  const objects = new Map<string, Stored>();
  const cache = new Map<string, string>();
  const rejected = new Set<string>();
  let version = 0;
  const view = (stored: Stored) => ({
    etag: stored.etag,
    customMetadata: { contentHash: stored.contentHash },
    text: async () => stored.body,
    json: async () => JSON.parse(stored.body),
  });
  const bucket = {
    get: async (key: string) => {
      const stored = objects.get(key);
      return stored ? view(stored) : null;
    },
    head: async (key: string) => {
      const stored = objects.get(key);
      return stored ? { etag: stored.etag } : null;
    },
    put: async (
      key: string,
      body: string,
      options: { onlyIf: Condition; customMetadata?: { contentHash: string } },
    ) => {
      const current = objects.get(key);
      const accepted =
        !rejected.has(key) &&
        ("etagMatches" in options.onlyIf
          ? current !== undefined && current.etag === options.onlyIf.etagMatches
          : current === undefined);
      if (!accepted) return null;
      version += 1;
      const stored = {
        body,
        etag: `etag-${version}`,
        contentHash: options.customMetadata ? options.customMetadata.contentHash : "",
      };
      objects.set(key, stored);
      return { etag: stored.etag };
    },
    delete: async (key: string) => {
      objects.delete(key);
    },
  };
  const kv = {
    get: async (key: string) => (cache.has(key) ? cache.get(key) : null),
    put: async (key: string, value: string) => {
      cache.set(key, value);
    },
    delete: async (key: string) => {
      cache.delete(key);
    },
  };
  return { objects, cache, rejected, bucket, kv };
}

export const storage = createMemoryStorage();

export function resetStorage() {
  storage.objects.clear();
  storage.cache.clear();
  storage.rejected.clear();
}
