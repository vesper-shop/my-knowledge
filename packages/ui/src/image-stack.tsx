import { Children, isValidElement, useState, type ReactNode } from "react";

import { Button } from "./components/button";
import { ChevronLeft, ChevronRight } from "./icons";

export type ImageStackLabels = { nextImage: string; previousImage: string };

export function ImageStack({
  children,
  labels,
}: {
  children: ReactNode;
  labels: ImageStackLabels;
}) {
  const figures = Children.toArray(children).filter(isValidElement);
  const [active, setActive] = useState(0);
  const count = figures.length;
  const move = (step: number) => setActive((current) => (current + step + count) % count);
  return (
    <div className="image-stack">
      <div className="image-stack-cards">
        {figures.map((figure, index) => {
          const depth = (index - active + count) % count;
          return (
            <div
              key={index}
              className="image-stack-card"
              data-depth={Math.min(depth, 3)}
              inert={depth !== 0}
              onClick={depth === 0 ? () => move(1) : undefined}
            >
              {figure}
            </div>
          );
        })}
      </div>
      <div className="image-stack-controls">
        <Button
          size="icon-xs"
          variant="ghost"
          aria-label={labels.previousImage}
          title={labels.previousImage}
          onClick={() => move(-1)}
        >
          <ChevronLeft aria-hidden="true" />
        </Button>
        <span aria-live="polite">
          {active + 1} / {count}
        </span>
        <Button
          size="icon-xs"
          variant="ghost"
          aria-label={labels.nextImage}
          title={labels.nextImage}
          onClick={() => move(1)}
        >
          <ChevronRight aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
