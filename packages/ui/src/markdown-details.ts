import type { Element, ElementContent, Root } from "hast";
import type { Plugin } from "unified";
import { visit } from "unist-util-visit";

import { detailsClosing, detailsOpening, detailsSummary } from "@my-knowledge/content";

const summary = (text: string): Element => ({
  type: "element",
  tagName: "summary",
  properties: {},
  children: [{ type: "text", value: text.trim() }],
});

type Level = { children: ElementContent[]; details: Element | null };

function fold(children: ElementContent[]) {
  const root: Level = { children: [], details: null };
  const parents: Level[] = [];
  let level = root;
  for (const node of children) {
    if (node.type === "raw") {
      const html = node.value.trim();
      const start = detailsOpening.exec(html);
      if (start) {
        const details: Element = {
          type: "element",
          tagName: "details",
          properties: { open: Boolean(start[1]) },
          children: start[2] === undefined ? [] : [summary(start[2])],
        };
        if (start[3]?.trim())
          details.children.push({
            type: "element",
            tagName: "p",
            properties: {},
            children: [{ type: "text", value: start[3].trim() }],
          });
        level.children.push(details);
        if (!start[4]) {
          parents.push(level);
          level = { children: details.children, details };
        }
        continue;
      }
      const label = detailsSummary.exec(html);
      if (
        label?.[1] !== undefined &&
        level.details &&
        !level.details.children.some((child) => child.type === "element")
      ) {
        level.details.children.push(summary(label[1]));
        continue;
      }
      if (detailsClosing.test(html)) {
        const parent = parents.pop();
        if (parent) {
          level = parent;
          continue;
        }
      }
    }
    level.children.push(node);
  }
  return root.children;
}

export const markdownDetails: Plugin<[], Root> = () => (tree: Root) => {
  tree.children = fold(tree.children.filter((node) => node.type !== "doctype"));
  visit(tree, "element", (node) => {
    node.children = fold(node.children);
  });
};
