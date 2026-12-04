import { lazy, Suspense, useMemo, useRef, type UIEvent } from "react";

import getCaretCoordinates from "textarea-caret";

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
  const anchors = useRef<{ key: string; points: [number, number][] } | null>(null);

  function follow(event: UIEvent<HTMLElement>, forward: boolean) {
    const origin = event.currentTarget;
    if (following.current === origin) {
      following.current = null;
      return;
    }
    const text = source.current;
    const view = preview.current;
    if (!text || !view) return;
    const key = `${text.value.length}:${text.clientWidth}:${text.scrollHeight}:${view.scrollHeight}`;
    if (anchors.current?.key !== key) {
      const top = view.getBoundingClientRect().top - view.scrollTop;
      const end: [number, number] = [
        text.scrollHeight - text.clientHeight,
        view.scrollHeight - view.clientHeight,
      ];
      let last: [number, number] = [0, 0];
      const points = [last];
      for (const block of view.querySelectorAll<HTMLElement>("[data-source-offset]")) {
        const point: [number, number] = [
          getCaretCoordinates(text, Number(block.dataset.sourceOffset)).top,
          block.getBoundingClientRect().top - top,
        ];
        if (point[0] <= last[0] || point[1] <= last[1] || point[0] >= end[0] || point[1] >= end[1])
          continue;
        points.push(point);
        last = point;
      }
      points.push(end);
      anchors.current = { key, points };
    }
    const from = forward ? 0 : 1;
    const to = forward ? 1 : 0;
    let previous: [number, number] = [0, 0];
    let next = origin.scrollTop;
    for (const point of anchors.current.points) {
      next = point[to];
      if (point[from] >= origin.scrollTop) {
        const span = point[from] - previous[from];
        if (span > 0)
          next =
            previous[to] +
            ((origin.scrollTop - previous[from]) / span) * (point[to] - previous[to]);
        break;
      }
      previous = point;
    }
    const target = forward ? view : text;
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
        onScroll={(event) => follow(event, true)}
        ref={source}
      />
      <div
        aria-label={messages.preview}
        className="article-editor-preview"
        ref={preview}
        role="region"
        onScroll={(event) => follow(event, false)}
        tabIndex={0}
      >
        <Suspense fallback={null}>
          <MarkdownPreview markdown={markdown} labels={labels} failure={messages.previewFailed} />
        </Suspense>
      </div>
    </div>
  );
}
