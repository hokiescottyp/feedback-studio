"use client";

import { useEffect, useRef } from "react";

interface SelectionPopoverProps {
  rect: DOMRect | null;
  onAddComment: () => void;
}

export function SelectionPopover({ rect, onAddComment }: SelectionPopoverProps) {
  if (!rect) return null;

  // iOS positions its native callout below the selection when the selection is
  // in the top half of the screen, and above when in the bottom half.
  // Place our button on the opposite side to avoid overlap.
  //
  // rect is from getBoundingClientRect() — viewport-relative coords.
  // The parent container is position:fixed so our top/left are also viewport-relative.
  const BUTTON_H = 36;
  const BUTTON_W = 110;
  const SAFE_TOP = 60;                              // clears the nav bar
  const SAFE_BOTTOM = window.innerHeight - BUTTON_H - 16; // clears bottom / home indicator

  const selectionInTopHalf = rect.top < window.innerHeight / 2;
  const preferredTop = selectionInTopHalf
    ? rect.top - BUTTON_H - 8   // above selection (iOS callout is below)
    : rect.bottom + 8;           // below selection (iOS callout is above)

  const top = Math.max(SAFE_TOP, Math.min(preferredTop, SAFE_BOTTOM));
  const left = Math.max(
    BUTTON_W / 2 + 8,
    Math.min(rect.left + rect.width / 2, window.innerWidth - BUTTON_W / 2 - 8)
  );

  return (
    <div
      className="fixed z-50 pointer-events-none"
      style={{ top: 0, left: 0, width: "100%", height: "100%" }}
    >
      <button
        className="absolute bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium px-3 py-1.5 rounded-full shadow-lg pointer-events-auto transition-colors"
        style={{
          top: `${top}px`,
          left: `${left}px`,
          transform: "translateX(-50%)",
        }}
        onMouseDown={(e) => {
          // Prevent mousedown from clearing the selection
          e.preventDefault();
        }}
        onClick={onAddComment}
      >
        + Comment
      </button>
    </div>
  );
}
