"use client";

import { useEffect, useRef, useState, useLayoutEffect } from "react";
import type { Comment } from "@/types";

// Mermaid is browser-only — imported lazily inside useEffect

interface MermaidDiagramProps {
  code: string;
  diagramIndex: number;
  comments: Comment[];
  mode: "browse" | "comment";
  onNodeClick: (nodeId: string, nodeLabel: string) => void;
  onPinClick: (commentId: string) => void;
  focusedCommentId: string | null;
}

function extractNodeLabel(nodeEl: Element): string {
  // Try foreignObject text content (flowchart with htmlLabels: true)
  const fo = nodeEl.querySelector("foreignObject");
  if (fo?.textContent?.trim()) return fo.textContent.trim().slice(0, 80);
  // Try SVG <text> element (sequence, class diagrams)
  const textEl = nodeEl.querySelector("text");
  if (textEl?.textContent?.trim()) return textEl.textContent.trim().slice(0, 80);
  // Fall back to the data-id attribute
  return nodeEl.getAttribute("data-id") ?? "node";
}

// Build a sequential pin number map for root comments (by createdAt order)
function buildPinNumbers(comments: Comment[]): Map<string, number> {
  const roots = comments.filter((c) => !c.parentId && c.diagramNodeId);
  const map = new Map<string, number>();
  roots.forEach((c, i) => map.set(c.id, i + 1));
  return map;
}

let mermaidInitialized = false;

export function MermaidDiagram({
  code,
  diagramIndex,
  comments,
  mode,
  onNodeClick,
  onPinClick,
  focusedCommentId,
}: MermaidDiagramProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const panzoomRef = useRef<ReturnType<typeof import("@panzoom/panzoom")["default"]> | null>(null);
  const cleanupListenersRef = useRef<(() => void) | null>(null);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [svgReady, setSvgReady] = useState(false);

  // Diagram comments are those with matching diagramIndex (or all, for pin display)
  const diagramComments = comments.filter(
    (c) => c.diagramNodeId != null && c.diagramIndex === diagramIndex
  );

  // Phase 1: Render mermaid SVG
  useEffect(() => {
    if (!wrapperRef.current) return;

    let cancelled = false;
    setSvgReady(false);
    setRenderError(null);

    // Destroy existing panzoom before replacing SVG
    if (panzoomRef.current) {
      panzoomRef.current.destroy();
      panzoomRef.current = null;
    }
    if (cleanupListenersRef.current) {
      cleanupListenersRef.current();
      cleanupListenersRef.current = null;
    }

    const containerId = `mermaid-container-${diagramIndex}`;
    const renderId = `mermaid-svg-${diagramIndex}-${Date.now()}`;

    (async () => {
      try {
        const mermaid = (await import("mermaid")).default;

        if (!mermaidInitialized) {
          const isDark = document.documentElement.classList.contains("dark");
          mermaid.initialize({
            startOnLoad: false,
            theme: isDark ? "dark" : "default",
            securityLevel: "loose", // Required for foreignObject HTML labels
            flowchart: { useMaxWidth: false, htmlLabels: true },
          });
          mermaidInitialized = true;
        }

        const { svg } = await mermaid.render(renderId, code);
        if (cancelled || !wrapperRef.current) return;

        wrapperRef.current.innerHTML = svg;

        const svgEl = wrapperRef.current.querySelector("svg");
        if (!svgEl) return;

        // Remove fixed dimensions so the SVG fills its container
        svgEl.removeAttribute("width");
        svgEl.removeAttribute("height");
        svgEl.style.width = "100%";
        svgEl.style.height = "100%";
        svgEl.style.minWidth = "100%";
        svgEl.style.display = "block";

        svgRef.current = svgEl as SVGSVGElement;
        setSvgReady(true);
      } catch (err) {
        if (!cancelled) {
          setRenderError(err instanceof Error ? err.message : "Failed to render diagram");
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [code, diagramIndex]);

  // Phase 2: Initialize panzoom after SVG is ready
  useEffect(() => {
    if (!svgReady || !svgRef.current || !wrapperRef.current) return;

    (async () => {
      const Panzoom = (await import("@panzoom/panzoom")).default;
      const svgEl = svgRef.current;
      if (!svgEl) return;

      const pz = Panzoom(svgEl, {
        maxScale: 8,
        minScale: 0.3,
        contain: "outside",
        excludeClass: "mermaid-pin-badge",
        cursor: "grab",
      });
      panzoomRef.current = pz;

      // Enable wheel zoom on the wrapper (not SVG) to avoid conflicts
      const wrapper = wrapperRef.current;
      const onWheel = (e: WheelEvent) => {
        e.preventDefault();
        pz.zoomWithWheel(e);
      };
      wrapper?.addEventListener("wheel", onWheel, { passive: false });

      return () => {
        wrapper?.removeEventListener("wheel", onWheel);
      };
    })();

    return () => {
      if (panzoomRef.current) {
        panzoomRef.current.destroy();
        panzoomRef.current = null;
      }
    };
  }, [svgReady]);

  // Phase 3: Attach click listeners in comment mode
  useEffect(() => {
    if (!svgReady || !svgRef.current) return;
    if (cleanupListenersRef.current) {
      cleanupListenersRef.current();
      cleanupListenersRef.current = null;
    }

    const svgEl = svgRef.current;
    const nodes = svgEl.querySelectorAll<SVGGElement>("g.node[data-id]");
    const handlers: Array<{ el: Element; type: string; fn: EventListener }> = [];

    nodes.forEach((nodeEl) => {
      const nodeId = nodeEl.getAttribute("data-id")!;

      if (mode === "comment") {
        nodeEl.style.cursor = "crosshair";

        let startX = 0;
        let startY = 0;

        const onPointerDown = (e: Event) => {
          const pe = e as PointerEvent;
          startX = pe.clientX;
          startY = pe.clientY;
        };

        const onPointerUp = (e: Event) => {
          const pe = e as PointerEvent;
          const dx = Math.abs(pe.clientX - startX);
          const dy = Math.abs(pe.clientY - startY);
          // Only treat as click if pointer barely moved (not a pan gesture)
          if (dx < 6 && dy < 6) {
            const label = extractNodeLabel(nodeEl);
            onNodeClick(nodeId, label);
          }
        };

        nodeEl.addEventListener("pointerdown", onPointerDown);
        nodeEl.addEventListener("pointerup", onPointerUp);
        handlers.push({ el: nodeEl, type: "pointerdown", fn: onPointerDown });
        handlers.push({ el: nodeEl, type: "pointerup", fn: onPointerUp });
      } else {
        nodeEl.style.cursor = "";
      }
    });

    cleanupListenersRef.current = () => {
      handlers.forEach(({ el, type, fn }) => el.removeEventListener(type, fn));
    };

    return () => {
      if (cleanupListenersRef.current) {
        cleanupListenersRef.current();
        cleanupListenersRef.current = null;
      }
    };
  }, [svgReady, mode, onNodeClick]);

  // Phase 4: Inject pin badges and highlight focused node (after layout)
  useLayoutEffect(() => {
    if (!svgReady || !svgRef.current) return;

    const svgEl = svgRef.current;

    // Remove existing pin layer
    svgEl.querySelector(".mermaid-pin-layer")?.remove();

    // Clear node highlights
    svgEl.querySelectorAll<SVGGElement>("g.node[data-id]").forEach((el) => {
      el.style.filter = "";
    });

    // Highlight focused node
    if (focusedCommentId) {
      const focusedComment = diagramComments.find((c) => c.id === focusedCommentId);
      if (focusedComment?.diagramNodeId) {
        const nodeEl = svgEl.querySelector<SVGGElement>(
          `g.node[data-id="${CSS.escape(focusedComment.diagramNodeId)}"]`
        );
        if (nodeEl) {
          nodeEl.style.filter = "drop-shadow(0 0 6px #3b82f6) brightness(1.15)";
        }
      }
    }

    // Inject pins for root diagram comments
    const rootComments = diagramComments.filter((c) => !c.parentId);
    if (rootComments.length === 0) return;

    const pinNumbers = buildPinNumbers(diagramComments);
    const pinLayer = document.createElementNS("http://www.w3.org/2000/svg", "g");
    pinLayer.setAttribute("class", "mermaid-pin-layer");

    // Use requestAnimationFrame to ensure getBBox() works after layout
    requestAnimationFrame(() => {
      rootComments.forEach((comment) => {
        if (!comment.diagramNodeId) return;
        const nodeEl = svgEl.querySelector<SVGGElement>(
          `g.node[data-id="${CSS.escape(comment.diagramNodeId)}"]`
        );
        if (!nodeEl) return;

        let bbox: DOMRect | SVGRect;
        try {
          bbox = nodeEl.getBBox();
        } catch {
          return;
        }
        if (bbox.width === 0 && bbox.height === 0) return;

        const pinX = bbox.x + bbox.width;
        const pinY = bbox.y;
        const pinNum = pinNumbers.get(comment.id) ?? 0;
        const isFocused = comment.id === focusedCommentId;
        const isResolved = comment.resolved;

        const fo = document.createElementNS("http://www.w3.org/2000/svg", "foreignObject");
        fo.setAttribute("x", String(pinX - 10));
        fo.setAttribute("y", String(pinY - 10));
        fo.setAttribute("width", "22");
        fo.setAttribute("height", "22");
        fo.setAttribute("overflow", "visible");

        const badge = document.createElement("div");
        badge.className = "mermaid-pin-badge";
        Object.assign(badge.style, {
          width: "20px",
          height: "20px",
          background: isResolved ? "#9ca3af" : isFocused ? "#f97316" : "#facc15",
          border: `2px solid ${isResolved ? "#6b7280" : isFocused ? "#ea580c" : "#ca8a04"}`,
          borderRadius: "50%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: "10px",
          fontWeight: "700",
          color: isResolved ? "#f9fafb" : "#713f12",
          cursor: "pointer",
          boxShadow: "0 1px 3px rgba(0,0,0,0.4)",
          transform: isFocused ? "scale(1.3)" : "scale(1)",
          transition: "transform 0.1s",
          userSelect: "none",
        });
        badge.textContent = String(pinNum);
        badge.addEventListener("click", (e) => {
          e.stopPropagation();
          onPinClick(comment.id);
        });

        fo.appendChild(badge);
        pinLayer.appendChild(fo);
      });

      if (pinLayer.childNodes.length > 0) {
        svgEl.appendChild(pinLayer);
      }
    });
  }, [svgReady, diagramComments, focusedCommentId, onPinClick]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (panzoomRef.current) {
        panzoomRef.current.destroy();
        panzoomRef.current = null;
      }
      if (cleanupListenersRef.current) {
        cleanupListenersRef.current();
        cleanupListenersRef.current = null;
      }
    };
  }, []);

  if (renderError) {
    return (
      <div className="my-4 rounded-lg border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-900/20 p-4">
        <p className="text-sm font-medium text-red-700 dark:text-red-400 mb-1">Diagram error</p>
        <pre className="text-xs text-red-600 dark:text-red-500 whitespace-pre-wrap">{renderError}</pre>
      </div>
    );
  }

  return (
    <div className="my-4 not-prose">
      {mode === "comment" && (
        <p className="text-xs text-blue-600 dark:text-blue-400 mb-1 flex items-center gap-1">
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
            <circle cx="6" cy="6" r="5" stroke="currentColor" strokeWidth="1.5" />
            <path d="M6 4v4M4 6h4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
          Click a node to comment
        </p>
      )}
      <div
        className="relative overflow-hidden rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900"
        style={{ height: "480px" }}
      >
        <div
          ref={wrapperRef}
          className="w-full h-full"
          style={{ touchAction: "none" }}
        />
        {/* Zoom controls */}
        {svgReady && panzoomRef.current && (
          <div className="absolute bottom-3 right-3 flex flex-col gap-1 pointer-events-auto z-10">
            <button
              className="w-7 h-7 rounded bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 shadow text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 flex items-center justify-center text-base font-semibold leading-none"
              onClick={() => panzoomRef.current?.zoomIn()}
              title="Zoom in"
            >
              +
            </button>
            <button
              className="w-7 h-7 rounded bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 shadow text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 flex items-center justify-center text-base font-semibold leading-none"
              onClick={() => panzoomRef.current?.zoomOut()}
              title="Zoom out"
            >
              −
            </button>
            <button
              className="w-7 h-7 rounded bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 shadow text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 flex items-center justify-center"
              onClick={() => panzoomRef.current?.reset()}
              title="Reset zoom"
            >
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                <path d="M2 6a4 4 0 1 1 4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                <path d="M2 9V6H5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
