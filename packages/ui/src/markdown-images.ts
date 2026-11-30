import type { Element, Root, RootContent } from "hast";
import type { Plugin } from "unified";
import { SKIP, visit } from "unist-util-visit";

function standaloneImages(node: RootContent) {
  if (node.type !== "element" || node.tagName !== "p") return null;
  const images: Element[] = [];
  for (const child of node.children) {
    if (child.type === "text" && !child.value.trim()) continue;
    if (child.type === "element" && child.tagName === "br") continue;
    if (child.type !== "element" || child.tagName !== "img") return null;
    images.push(child);
  }
  return images.length ? images : null;
}

function imageFigure(image: Element): Element {
  const caption = image.properties.title || image.properties.alt;
  const figcaption: Element = {
    type: "element",
    tagName: "figcaption",
    properties: {},
    children: [{ type: "text", value: String(caption) }],
  };
  return {
    type: "element",
    tagName: "figure",
    properties: { className: ["markdown-figure"] },
    children: caption ? [image, figcaption] : [image],
  };
}

function groupImages<Node extends RootContent>(nodes: Node[]) {
  const grouped: (Node | Element)[] = [];
  let run: Element[] = [];
  const flush = () => {
    if (run.length > 1)
      grouped.push({
        type: "element",
        tagName: "image-stack",
        properties: {},
        children: run.map(imageFigure),
      });
    else if (run[0]) grouped.push(imageFigure(run[0]));
    run = [];
  };
  for (const node of nodes) {
    const images = standaloneImages(node);
    if (images) run.push(...images);
    else if (!run.length || node.type !== "text" || node.value.trim()) {
      flush();
      grouped.push(node);
    }
  }
  flush();
  return grouped;
}

/**
 * Images load lazily without referrers. A paragraph holding only images becomes a captioned
 * figure; consecutive ones become an `image-stack` rendered by `ImageStack`.
 */
export const markdownImages: Plugin<[], Root> = () => (tree: Root) => {
  visit(tree, "element", (node) => {
    if (node.tagName === "img")
      Object.assign(node.properties, {
        loading: "lazy",
        decoding: "async",
        referrerPolicy: "no-referrer",
      });
  });
  tree.children = groupImages(tree.children);
  visit(tree, "element", (node) => {
    if (node.tagName === "p") return SKIP;
    node.children = groupImages(node.children);
  });
};
