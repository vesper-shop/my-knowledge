import { lazy, Suspense, useMemo, useRef, type UIEvent } from "react";

import { markdownLabels } from "@/articles/markdown-labels";
import type { InterfaceMessages } from "@/i18n/registry";

const MarkdownPreview = lazy(() =>
  import("./markdown-preview").then((module) => ({ default: module.MarkdownPreview })),
);

export function ArticleEditorWorkspace({
  disabled,
  markdown,
  messages,
  onChange,
}: {
  disabled: boolean;
  markdown: string;
  messages: InterfaceMessages["article"];
  onChange: (markdown: string) => void;
}) {
  const labels = useMemo(() => markdownLabels(messages), [messages]);
  const source = useRef<HTMLTextAreaElement>(null);
  const preview = useRef<HTMLDivElement>(null);
  const following = useRef<HTMLElement | null>(null);

  function follow(event: UIEvent<HTMLElement>, target: HTMLElement | null) {
    const origin = event.currentTarget;
    if (following.current === origin) {
      following.current = null;
      return;
    }
    if (!target) return;
    const range = origin.scrollHeight - origin.clientHeight;
    const next =
      range > 0 ? (origin.scrollTop / range) * (target.scrollHeight - target.clientHeight) : 0;
    if (Math.abs(target.scrollTop - next) < 1) return;
    following.current = target;
    target.scrollTop = next;
  }

  return (
    <div className="article-editor-workspace">
      <textarea
        aria-label={messages.markdownSource}
        className="article-editor-source"
        disabled={disabled}
        spellCheck={false}
        placeholder={messages.writePlaceholder}
        value={markdown}
        onChange={(event) => onChange(event.target.value)}
        onScroll={(event) => follow(event, preview.current)}
        ref={source}
      />
      <div
        aria-label={messages.preview}
        className="article-editor-preview"
        ref={preview}
        role="region"
        onScroll={(event) => follow(event, source.current)}
        tabIndex={0}
      >
        <Suspense fallback={null}>
          <MarkdownPreview markdown={markdown} labels={labels} failure={messages.previewFailed} />
        </Suspense>
      </div>
    </div>
  );
}
