/**
 * Build a unique CSS selector path for a DOM element.
 * Walks up the DOM from el to <body>, building the most specific stable segment at each level.
 * Stops at body or 6 levels deep.
 */
export function buildSelector(el: Element): string {
  const segments: string[] = [];
  let current: Element | null = el;
  let depth = 0;

  while (current && current.tagName !== 'BODY' && current.tagName !== 'HTML' && depth < 6) {
    const tag = current.tagName.toLowerCase();

    if (current.id) {
      segments.unshift(`#${current.id}`);
      break; // IDs are unique — stop here
    }

    // Build nth-child segment
    const parent = current.parentElement;
    if (parent) {
      const siblings = Array.from(parent.children);
      const sameTagSiblings = siblings.filter(s => s.tagName === current!.tagName);
      if (sameTagSiblings.length === 1) {
        segments.unshift(tag);
      } else {
        const index = siblings.indexOf(current) + 1;
        segments.unshift(`${tag}:nth-child(${index})`);
      }
    } else {
      segments.unshift(tag);
    }

    current = current.parentElement;
    depth++;
  }

  return segments.join(' > ') || el.tagName.toLowerCase();
}

/**
 * Returns a human-readable label for an element: its text content, aria-label, or title.
 */
export function elementLabelText(el: Element): string {
  const ariaLabel = el.getAttribute('aria-label');
  if (ariaLabel) return ariaLabel.slice(0, 60);
  const title = el.getAttribute('title');
  if (title) return title.slice(0, 60);
  const text = (el as HTMLElement).innerText?.trim();
  if (text) return text.slice(0, 60);
  return el.tagName.toLowerCase();
}
