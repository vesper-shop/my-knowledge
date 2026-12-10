import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

import {
  deleteArticleIf,
  findArticle,
  findTranslations,
  insertArticle,
  listTranslations,
  readIndex,
  saveTranslation,
  updateArticleIf,
  type ArticleRow,
} from "@/articles/persistence/store";
import { withRequestScope } from "@/request";

const bucket = vi.hoisted(() => {
  const state: { body: string | null; etag: number; conflicts: number } = {
    body: null,
    etag: 0,
    conflicts: 0,
  };
  return {
    state,
    get: vi.fn(async () => {
      const body = state.body;
      if (body === null) return null;
      return { etag: String(state.etag), json: async () => JSON.parse(body) };
    }),
    put: vi.fn(
      async (
        _key: string,
        body: string,
        options: { onlyIf: { etagMatches: string } | { etagDoesNotMatch: string } },
      ) => {
        if (state.conflicts > 0) {
          state.conflicts -= 1;
          state.etag += 1;
          return null;
        }
        const current = String(state.etag);
        const accepted =
          "etagMatches" in options.onlyIf
            ? options.onlyIf.etagMatches === current && state.body !== null
            : state.body === null;
        if (!accepted) return null;
        state.body = body;
        state.etag += 1;
        return {};
      },
    ),
  };
});

vi.mock("cloudflare:workers", () => ({
  env: { KNOWLEDGE_BUCKET: { get: bucket.get, put: bucket.put } },
}));

const row = (id: string, updatedAt = "2026-01-01T00:00:00.000Z"): ArticleRow => ({
  id,
  title: id,
  summary: "",
  contentHash: `${id}-hash`,
  tagsJson: "[]",
  visibility: "public",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt,
});

const translation = (articleId: string, locale: "en" | "ja", title: string) => ({
  articleId,
  locale,
  title,
  summary: "",
  sourceHash: `${articleId}-hash`,
});

const seed = (articles: ArticleRow[], translations: ReturnType<typeof translation>[] = []) => {
  bucket.state.body = JSON.stringify({ articles, translations });
  bucket.state.etag = 1;
};

beforeEach(() => {
  bucket.state.body = null;
  bucket.state.etag = 0;
  bucket.state.conflicts = 0;
  bucket.get.mockClear();
  bucket.put.mockClear();
});

describe("article index reads", () => {
  it("reads an empty index before the first article", async () => {
    await expect(readIndex(env)).resolves.toEqual({ articles: [], translations: [] });
  });

  it("reads R2 on every call outside a request snapshot", async () => {
    seed([row("one")]);
    await readIndex(env);
    await readIndex(env);
    expect(bucket.get).toHaveBeenCalledTimes(2);
  });

  it("shares one R2 read across a request snapshot", async () => {
    seed([row("one")], [translation("one", "en", "One")]);
    const found = await withRequestScope(async () => {
      const [article, translations, index] = await Promise.all([
        findArticle(env, "one"),
        findTranslations(env, "one"),
        readIndex(env),
      ]);
      return { article, translations, index };
    });
    expect(bucket.get).toHaveBeenCalledTimes(1);
    expect(found.article).toMatchObject({ id: "one" });
    expect(found.translations).toHaveLength(1);
    expect(found.index.articles).toHaveLength(1);
  });

  it("isolates snapshots between requests", async () => {
    seed([row("one")]);
    await withRequestScope(() => readIndex(env));
    seed([row("one"), row("two")]);
    const index = await withRequestScope(() => readIndex(env));
    expect(index.articles.map(({ id }) => id)).toEqual(["one", "two"]);
  });

  it("filters translations by locale", async () => {
    seed([row("one")], [translation("one", "en", "One"), translation("one", "ja", "Ichi")]);
    await expect(listTranslations(env, "ja")).resolves.toEqual([translation("one", "ja", "Ichi")]);
  });
});

describe("article index changes", () => {
  it("creates the index with the first article", async () => {
    await expect(insertArticle(env, row("one"))).resolves.toEqual(row("one"));
    expect(bucket.put).toHaveBeenCalledWith(
      "knowledge/index.json",
      expect.any(String),
      expect.objectContaining({ onlyIf: { etagDoesNotMatch: "*" } }),
    );
    expect((await readIndex(env)).articles).toEqual([row("one")]);
  });

  it("refuses a duplicate article without writing", async () => {
    seed([row("one")]);
    await expect(insertArticle(env, row("one"))).resolves.toBeUndefined();
    expect(bucket.put).not.toHaveBeenCalled();
  });

  it("retries a write that lost an etag race", async () => {
    seed([row("one")]);
    bucket.state.conflicts = 2;
    await insertArticle(env, row("two"));
    expect(bucket.put).toHaveBeenCalledTimes(3);
    expect((await readIndex(env)).articles.map(({ id }) => id)).toEqual(["one", "two"]);
  });

  it("fails after the index keeps changing", async () => {
    seed([row("one")]);
    bucket.state.conflicts = 5;
    await expect(insertArticle(env, row("two"))).rejects.toThrow("kept changing");
  });

  it("updates only the expected version", async () => {
    seed([row("one")]);
    const expected = { contentHash: "one-hash", updatedAt: "2026-01-01T00:00:00.000Z" };
    await expect(
      updateArticleIf(env, "one", { ...expected, updatedAt: "stale" }, { title: "New" }),
    ).resolves.toBeUndefined();
    await expect(updateArticleIf(env, "one", expected, { title: "New" })).resolves.toMatchObject({
      id: "one",
      title: "New",
    });
  });

  it("deletes an article with its translations", async () => {
    seed(
      [row("one"), row("two")],
      [translation("one", "en", "One"), translation("two", "en", "Two")],
    );
    const expected = { contentHash: "one-hash", updatedAt: "2026-01-01T00:00:00.000Z" };
    await expect(deleteArticleIf(env, "one", { ...expected, contentHash: "x" })).resolves.toBe(
      undefined,
    );
    await expect(deleteArticleIf(env, "one", expected)).resolves.toBe(true);
    expect(await readIndex(env)).toEqual({
      articles: [row("two")],
      translations: [translation("two", "en", "Two")],
    });
  });

  it("replaces a translation for the same locale", async () => {
    seed([row("one")], [translation("one", "en", "Old")]);
    await expect(saveTranslation(env, translation("one", "en", "New"), null)).resolves.toBeNull();
    expect((await readIndex(env)).translations).toEqual([translation("one", "en", "New")]);
  });

  it("saves a translation together with its article version", async () => {
    seed([row("one")]);
    const expected = { contentHash: "one-hash", updatedAt: "2026-01-01T00:00:00.000Z" };
    const values = { updatedAt: "2026-02-01T00:00:00.000Z" };
    await expect(
      saveTranslation(env, translation("one", "ja", "Ichi"), { expected, values }),
    ).resolves.toMatchObject(values);
    await expect(
      saveTranslation(env, translation("one", "ja", "Ni"), { expected, values }),
    ).resolves.toBeUndefined();
    expect((await readIndex(env)).translations).toEqual([translation("one", "ja", "Ichi")]);
  });
});
