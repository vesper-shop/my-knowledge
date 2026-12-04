export const detailsOpening =
  /^<details(\s+open)?\s*>\s*(?:<summary>([^<]*)<\/summary>)?([^<]*?)\s*(<\/details>)?$/iu;
export const detailsSummary = /^<summary>([^<]*)<\/summary>$/iu;
export const detailsClosing = /^<\/details>$/iu;

export function isDetailsHtml(html: string) {
  const value = html.trim();
  return [detailsOpening, detailsSummary, detailsClosing].some((pattern) => pattern.test(value));
}
