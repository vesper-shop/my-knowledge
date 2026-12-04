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
  const preview = useRef<HTMLDivElement>(null);

  function followSource(event: UIEvent<HTMLTextAreaElement>) {
    const source = event.currentTarget;
    const target = preview.current;
    if (!target) return;
    const range = source.scrollHeight - source.clientHeight;
    target.scrollTop =
      range > 0 ? (source.scrollTop / range) * (target.scrollHeight - target.clientHeight) : 0;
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
        onScroll={followSource}
      />
      <div
        aria-label={messages.preview}
        className="article-editor-preview"
        ref={preview}
        role="region"
        tabIndex={0}
      >
        <Suspense fallback={null}>
          <MarkdownPreview markdown={markdown} labels={labels} failure={messages.previewFailed} />
        </Suspense>
      </div>
    </div>
  );
}
