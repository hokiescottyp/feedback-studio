'use client';
import { RefObject } from 'react';
import { PinData } from '@/types/prototype';
import { buildSelector, elementLabelText } from '@/lib/element-selector';

interface Props {
  mode: 'browse' | 'comment';
  iframeRef: RefObject<HTMLIFrameElement>;
  onPinDrop: (pin: PinData) => void;
}

export function ClickOverlay({ mode, iframeRef, onPinDrop }: Props) {
  function handleClick(e: React.MouseEvent<HTMLDivElement>) {
    const iframe = iframeRef.current;
    if (!iframe?.contentDocument) return;

    const rect = iframe.getBoundingClientRect();
    const viewportX = e.clientX - rect.left;
    const viewportY = e.clientY - rect.top;

    const el = iframe.contentDocument.elementFromPoint(viewportX, viewportY);
    if (!el || el === iframe.contentDocument.body || el === iframe.contentDocument.documentElement) return;

    const scrollW = iframe.contentDocument.documentElement.scrollWidth;
    const scrollH = iframe.contentDocument.documentElement.scrollHeight;
    const scrollX = iframe.contentWindow?.scrollX ?? 0;
    const scrollY = iframe.contentWindow?.scrollY ?? 0;

    const docX = viewportX + scrollX;
    const docY = viewportY + scrollY;

    onPinDrop({
      selector: buildSelector(el),
      xPct: docX / scrollW,
      yPct: docY / scrollH,
      elementText: elementLabelText(el),
    });
  }

  return (
    <div
      className="absolute inset-0"
      style={{
        pointerEvents: mode === 'comment' ? 'auto' : 'none',
        cursor: mode === 'comment' ? 'crosshair' : 'default',
      }}
      onClick={handleClick}
    />
  );
}
