import tweet from "../fixtures/tweet.json" with { type: "json" };
import index from "../fixtures/index.json" with { type: "json" };
import { mkdir, writeFile, readFile } from "node:fs/promises";
import { test } from "@playwright/test";

import { putCache, putObject } from "../scripts/local-storage";

const objects: Array<[fixture: string, objectPath: string]> = [
  ["rich", "11111111-1111-4111-8111-111111111111"],
  ["related", "22222222-2222-4222-8222-222222222222"],
  ["private", "33333333-3333-4333-8333-333333333333"],
];

test("seeds disposable fixtures", async () => {
  const session = crypto.randomUUID();
  const sessionSeconds = 60 * 60 * 24 * 7;
  const authDirectory = new URL("../.auth/", import.meta.url);
  await mkdir(authDirectory, { recursive: true });
  await writeFile(
    new URL("owner.json", authDirectory),
    `${JSON.stringify(
      {
        cookies: [
          {
            name: "knowledge_session",
            value: session,
            domain: "127.0.0.1",
            path: "/",
            httpOnly: true,
            secure: false,
            sameSite: "Lax",
            expires: Math.floor(Date.now() / 1_000) + sessionSeconds,
          },
        ],
        origins: [],
      },
      null,
      2,
    )}\n`,
    "utf8",
  );

  await putCache(`session:${session}`, "owner", sessionSeconds);
  await putCache("embed:twitter:12345", JSON.stringify(tweet), 3600);
  await putObject("knowledge/index.json", JSON.stringify(index));
  for (const [fixture, objectPath] of objects) {
    const row = index.articles.find((article) => article.id === objectPath);
    if (!row) throw new Error("Missing fixture row");
    for (const locale of ["zh", "en", "ja"]) {
      const edition = await readFile(
        new URL(`../fixtures/${fixture}/${locale}.md`, import.meta.url),
        "utf8",
      );
      const key = locale === "zh" ? "zh.md" : `i18n/${locale}.md`;
      await putObject(`knowledge/${objectPath}/${key}`, edition, row.contentHash);
    }
  }
});
