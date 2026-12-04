import rehypeReact from "rehype-react";
import {
  Fragment,
  Suspense,
  use,
  useMemo,
  type AnchorHTMLAttributes,
  type ComponentProps,
  type ComponentType,
  type ReactNode,
} from "react";
import { jsx, jsxs } from "react/jsx-runtime";
import { unified } from "unified";

import type { ArtifactElement, CompiledMarkdown } from "./markdown-artifact";
import { CodeBlock } from "./code-block";
import { ImageGallery } from "./image-gallery";
import { MarkdownBody } from "./markdown-body";
import { PostText } from "./post-text";
import { renderMarkdownEmbed, type ResolvedEmbed } from "./markdown-embeds";
import type { StructuredBlockLabels, StructuredBlockProps } from "./structured-block.types";
import { TweetCard } from "./tweet-card";

declare module "unified" {
  interface CompileResultMap {
    ReactNode: ReactNode;
  }
}

type MarkdownProps = {
  compiled: CompiledMarkdown;
  labels: StructuredBlockLabels;
  structuredBlock: ComponentType<StructuredBlockProps>;
  embeds?: readonly Promise<ResolvedEmbed>[];
  link?: ComponentType<AnchorHTMLAttributes<HTMLAnchorElement>>;
};

function embedNode(
  node: ArtifactElement,
  link: MarkdownProps["link"],
  labels: MarkdownProps["labels"],
) {
  return unified()
    .use(rehypeReact, {
      Fragment,
      jsx,
      jsxs,
      components: {
        ...(link ? { a: link } : {}),
        "post-text": ({ children }: { children: ReactNode }) => (
          <PostText labels={labels}>{children}</PostText>
        ),
      },
    })
    .stringify({ type: "root", children: [node] });
}

function EnrichedEmbed({
  embed,
  link,
  labels,
}: {
  embed: Promise<ResolvedEmbed>;
  link: MarkdownProps["link"];
  labels: MarkdownProps["labels"];
}) {
  const result = use(embed);
  return result.kind === "tweet" ? (
    <TweetCard tweet={result.tweet} align={result.align} labels={labels} />
  ) : (
    embedNode(result.card, link, labels)
  );
}

export function Markdown({ compiled, labels, structuredBlock, embeds, link }: MarkdownProps) {
  const result = useMemo(() => {
    const { tree, deferredEmbeds } = compiled;
    return unified()
      .use(rehypeReact, {
        Fragment,
        jsx,
        jsxs,
        components: {
          ...(link ? { a: link } : {}),
          pre: (props: ComponentProps<"pre">) => <CodeBlock {...props} labels={labels} />,
          "image-gallery": ({ children }: { children: ReactNode }) => (
            <ImageGallery labels={labels}>{children}</ImageGallery>
          ),
          "structured-block": structuredBlock,
          "deferred-embed": ({ embedIndex }: { embedIndex: number }) => {
            const embed = deferredEmbeds[embedIndex];
            const resolved = embeds?.[embedIndex];
            if (!embed || !resolved) throw new Error("Deferred embed is missing");
            return (
              <Suspense
                fallback={
                  embed.kind === "articleList"
                    ? null
                    : embedNode(renderMarkdownEmbed(embed), link, labels)
                }
              >
                <EnrichedEmbed embed={resolved} link={link} labels={labels} />
              </Suspense>
            );
          },
        },
      })
      .stringify(tree);
  }, [compiled, labels, structuredBlock, embeds, link]);

  return <MarkdownBody>{result}</MarkdownBody>;
}
