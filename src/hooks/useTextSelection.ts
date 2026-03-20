"use client";

import { useEffect, useState, RefObject } from "react";
import { serializeSelection } from "@/lib/anchoring/serialize";
import type { AnchorData } from "@/types";

interface SelectionState {
  anchor: AnchorData | null;
  rect: DOMRect | null;
}

export function useTextSelection(containerRef: RefObject<HTMLElement>) {
  const [state, setState] = useState<SelectionState>({ anchor: null, rect: null });

  useEffect(() => {
    const handleSelectionChange = () => {
      const selection = window.getSelection();
      if (
        !selection ||
        selection.isCollapsed ||
        !selection.toString().trim() ||
        !containerRef.current
      ) {
        setState({ anchor: null, rect: null });
        return;
      }

      const range = selection.getRangeAt(0);

      // Only handle selections within our container
      if (!containerRef.current.contains(range.commonAncestorContainer)) {
        setState({ anchor: null, rect: null });
        return;
      }

      const anchor = serializeSelection(selection, containerRef.current);
      const rect = range.getBoundingClientRect();
      setState({ anchor, rect });
    };

    document.addEventListener("mouseup", handleSelectionChange);
    document.addEventListener("touchend", handleSelectionChange);

    return () => {
      document.removeEventListener("mouseup", handleSelectionChange);
      document.removeEventListener("touchend", handleSelectionChange);
    };
  }, [containerRef]);

  const clear = () => setState({ anchor: null, rect: null });

  return { ...state, clear };
}
