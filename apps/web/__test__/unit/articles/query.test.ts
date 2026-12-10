import { env } from "cloudflare:workers";
import { describe, expect, it, vi } from "vite-plus/test";

import {
  adjacentArticles,
  authorized,
  countTags,
  listArticles,
  listPublicArticleSummaries,
  listTags,
  searchArticles,
} from "@/articles/persistence/query";

const index = vi.hoisted((): { articles: Record<string, string>[]; translations: never[] } => ({
  articles: [],
  translations: [],
}));
vi.mock("cloudflare:workers", () => ({ env: {} }));
vi.mock("@/articles/persistence/store", () => ({ readIndex: async () => index }));

const row = (
  id: string,
  tags: string[],
  visibility: "public" | "private",
  createdAt = "2026-01-01T00:00:00.000Z",
) => ({
  id,
  title: id,
  summary: `${id} summary`,
  contentHash: id,
  tagsJson: JSON.stringify(tags),
  visibility,
  createdAt,
  updatedAt: createdAt,
});

const rows = [
  row("public-one", ["engineering/architecture", "engineering/testing/privacy"], "public"),
  row("public-two", ["engineering/architecture"], "public"),
  row("private-one", ["private/security"], "private"),
];

describe("article tag counts", () => {
  it("counts each article once for every hierarchical tag path", () => {
    expect(countTags(rows.filter(authorized("anonymous")))).toEqual([
      { path: "engineering", count: 2 },
      { path: "engineering/architecture", count: 2 },
      { path: "engineering/testing", count: 1 },
      { path: "engineering/testing/privacy", count: 1 },
    ]);
    expect(countTags(rows.filter(authorized("owner")))).toContainEqual({
      path: "private",
      count: 1,
    });
  });
});

const timeline = [
  row("oldest", ["notes"], "public", "2026-01-01T00:00:00.000Z"),
  row("secret", ["notes"], "private", "2026-02-01T00:00:00.000Z"),
  row("daily", ["daily"], "public", "2026-03-01T00:00:00.000Z"),
  row("middle", ["Engineering/Testing"], "public", "2026-04-01T00:00:00.000Z"),
  row("newest", ["engineering"], "public", "2026-05-01T00:00:00.000Z"),
];
index.articles = timeline;
const ids = (articles: { id: string }[]) => articles.map(({ id }) => id);
const query = { visibility: undefined, tags: [], cursor: undefined, limit: 10 };

describe("article listing", () => {
  it("hides private and daily articles from anonymous chronology", async () => {
    const page = await listArticles(env, "anonymous", query);
    expect(ids(page.articles)).toEqual(["newest", "middle", "oldest"]);
    expect(page.nextCursor).toBeNull();
  });

  it("never lists private articles for an anonymous private filter", async () => {
    await expect(
      listArticles(env, "anonymous", { ...query, visibility: "private" }),
    ).resolves.toEqual({ articles: [], nextCursor: null });
  });

  it("lists private articles for the owner", async () => {
    const page = await listArticles(env, "owner", { ...query, visibility: "private" });
    expect(ids(page.articles)).toEqual(["secret"]);
  });

  it("matches tag prefixes case-insensitively and reveals daily by tag", async () => {
    const engineering = await listArticles(env, "anonymous", { ...query, tags: ["engineering"] });
    expect(ids(engineering.articles)).toEqual(["newest", "middle"]);
    const daily = await listArticles(env, "anonymous", { ...query, tags: ["daily"] });
    expect(ids(daily.articles)).toEqual(["daily"]);
  });

  it("pages through chronology with an opaque cursor", async () => {
    const first = await listArticles(env, "anonymous", { ...query, limit: 2 });
    expect(ids(first.articles)).toEqual(["newest", "middle"]);
    if (first.nextCursor === null) throw new Error("Expected a second page");
    const second = await listArticles(env, "anonymous", {
      ...query,
      limit: 2,
      cursor: first.nextCursor,
    });
    expect(ids(second.articles)).toEqual(["oldest"]);
    expect(second.nextCursor).toBeNull();
  });

  it("publishes only public discoverable summaries", async () => {
    expect(ids(await listPublicArticleSummaries(env))).toEqual(["newest", "middle", "oldest"]);
  });
});

describe("article search and neighbours", () => {
  it("searches titles, summaries and tags within the authorized set", async () => {
    expect(ids(await searchArticles(env, "anonymous", " TESTING ", 10))).toEqual(["middle"]);
    expect(ids(await searchArticles(env, "anonymous", "notes", 10))).toEqual(["oldest"]);
    expect(ids(await searchArticles(env, "owner", "notes", 10))).toEqual(["secret", "oldest"]);
    expect(ids(await searchArticles(env, "anonymous", "summary", 1))).toEqual(["newest"]);
  });

  it("links neighbours without exposing private articles", async () => {
    const anonymous = await adjacentArticles(env, "anonymous", "oldest");
    expect(anonymous.next).toMatchObject({ id: "middle" });
    expect(anonymous.previous).toBeNull();
    const owner = await adjacentArticles(env, "owner", "oldest");
    expect(owner.next).toMatchObject({ id: "secret" });
  });

  it("returns no neighbours for an unknown article", async () => {
    await expect(adjacentArticles(env, "anonymous", "secret")).resolves.toEqual({
      next: null,
      previous: null,
    });
  });

  it("counts tags only for authorized articles", async () => {
    const anonymous = await listTags(env, "anonymous");
    expect(anonymous).toContainEqual({ path: "notes", count: 1 });
    const owner = await listTags(env, "owner");
    expect(owner).toContainEqual({ path: "notes", count: 2 });
  });
});
