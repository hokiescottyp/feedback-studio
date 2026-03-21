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
  const selectionInTopHalf = rect.top < window.innerHeight / 2;
  const top = selectionInTopHalf
    ? rect.top + window.scrollY - 44   // above selection (callout is below)
    : rect.bottom + window.scrollY + 8; // below selection (callout is above)
  const left = rect.left + rect.width / 2;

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
