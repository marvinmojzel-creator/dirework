"use client";

import { useRef, useState, type ReactNode } from "react";
import { Expand, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Size } from "@/lib/preview-session";

// Move the stage into a modal instead of running a second live overlay.
export function PreviewFrame({ children, size }: { children: ReactNode; size: Size }) {
  const modal = useRef<HTMLDialogElement>(null);
  const [large, setLarge] = useState(false);
  return (
    <div className="preview-frame">
      <div className="relative" style={{ aspectRatio: `${size.width}/${size.height}` }}>
        {!large && children}
      </div>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="mt-2 w-full gap-2"
        aria-label="Enlarge preview"
        title="Enlarge preview"
        aria-haspopup="dialog"
        onClick={() => {
          modal.current?.showModal();
          setLarge(true);
        }}
      >
        <Expand aria-hidden /> Enlarge preview
      </Button>
      <dialog
        ref={modal}
        className="large-preview m-auto rounded-2xl bg-popover text-popover-foreground border border-border p-3 shadow-2xl"
        aria-label="Enlarged preview"
        onClose={() => setLarge(false)}
        style={{ width: `min(96vw, calc((94dvh - 5rem) * ${size.width / size.height} + 1.5rem))` }}
      >
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="console-label">
            Preview · {size.width} × {size.height}
          </span>
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            aria-label="Close enlarged preview"
            onClick={() => modal.current?.close()}
          >
            <X aria-hidden />
          </Button>
        </div>
        {large && children}
      </dialog>
    </div>
  );
}
