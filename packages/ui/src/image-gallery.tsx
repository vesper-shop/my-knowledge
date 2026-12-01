import { Dialog } from "@base-ui/react/dialog";
import { Children, isValidElement, useState, type ReactNode } from "react";

import { Button } from "./components/button";
import { ChevronLeft, ChevronRight, Eye, X } from "./icons";
import { cn } from "./lib/cn";

export type ImageGalleryLabels = {
  closeImage: string;
  nextImage: string;
  openImage: string;
  previousImage: string;
  showImage: string;
};

const gridLimit = 9;

export function ImageGallery({
  children,
  labels,
}: {
  children: ReactNode;
  labels: ImageGalleryLabels;
}) {
  const figures = Children.toArray(children).filter(isValidElement<{ "data-blur"?: boolean }>);
  const [revealed, setRevealed] = useState<number[]>([]);
  const [active, setActive] = useState<number | null>(null);
  const concealed = (index: number) =>
    Boolean(figures[index]?.props["data-blur"]) && !revealed.includes(index);
  const viewable = figures.flatMap((_, index) => (concealed(index) ? [] : [index]));
  const position = active === null ? 0 : viewable.indexOf(active);
  const move = (step: number) =>
    setActive(viewable.at((position + step) % viewable.length) ?? null);

  return (
    <div className="image-gallery" data-count={Math.min(figures.length, gridLimit)}>
      <div className="image-gallery-grid">
        {figures.slice(0, gridLimit).map((figure, index) => (
          <div
            key={index}
            className={cn("image-gallery-cell", concealed(index) && "image-gallery-concealed")}
          >
            {figure}
            {concealed(index) ? (
              <button
                type="button"
                className="image-gallery-reveal"
                onClick={() => setRevealed((current) => [...current, index])}
              >
                <Eye aria-hidden="true" />
                {labels.showImage}
              </button>
            ) : (
              <button
                type="button"
                className="image-gallery-open"
                aria-label={labels.openImage}
                onClick={() => setActive(index)}
              >
                {index === gridLimit - 1 && figures.length > gridLimit && (
                  <span>+{figures.length - gridLimit}</span>
                )}
              </button>
            )}
          </div>
        ))}
      </div>
      <Dialog.Root open={active !== null} onOpenChange={(open) => open || setActive(null)}>
        <Dialog.Portal>
          <Dialog.Backdrop className="image-lightbox-backdrop" />
          <Dialog.Popup
            className="image-lightbox"
            aria-label={labels.openImage}
            onKeyDown={(event) => {
              if (event.key === "ArrowLeft") move(-1);
              if (event.key === "ArrowRight") move(1);
            }}
          >
            {active !== null && figures[active]}
            <div className="image-lightbox-controls">
              {viewable.length > 1 && (
                <>
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    aria-label={labels.previousImage}
                    title={labels.previousImage}
                    onClick={() => move(-1)}
                  >
                    <ChevronLeft aria-hidden="true" />
                  </Button>
                  <span aria-live="polite">
                    {position + 1} / {viewable.length}
                  </span>
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    aria-label={labels.nextImage}
                    title={labels.nextImage}
                    onClick={() => move(1)}
                  >
                    <ChevronRight aria-hidden="true" />
                  </Button>
                </>
              )}
              <Dialog.Close
                render={
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    aria-label={labels.closeImage}
                    title={labels.closeImage}
                  />
                }
              >
                <X aria-hidden="true" />
              </Dialog.Close>
            </div>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
