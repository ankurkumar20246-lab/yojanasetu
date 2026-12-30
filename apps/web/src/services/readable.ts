/**
 * Collect the primary readable text of the active page for text-to-speech.
 * Skips interactive controls, decoration, icons, and explicitly hidden nodes.
 */

const SKIP_TAGS: ReadonlySet<string> = new Set([
  "SCRIPT",
  "STYLE",
  "NOSCRIPT",
  "BUTTON",
  "A",
  "INPUT",
  "SELECT",
  "TEXTAREA",
  "SVG",
]);

const READABLE_MAX_CHARS = 5000;

function collectText(node: Node, parts: string[]): void {
  if (node.nodeType === Node.TEXT_NODE) {
    const value = node.textContent?.replace(/\s+/g, " ").trim();
    if (value) parts.push(value);
    return;
  }
  if (!(node instanceof Element)) return;
  if (SKIP_TAGS.has(node.tagName)) return;
  if (node.getAttribute("aria-hidden") === "true") return;
  if (node.hasAttribute("hidden")) return;
  if (node.classList.contains("no-read")) return;
  if (node.hasAttribute("data-no-read")) return;
  for (const child of Array.from(node.childNodes)) {
    collectText(child, parts);
  }
}

/** Read `[data-readaloud]` when present, otherwise the main landmark. */
export function getReadableText(root?: Element | null): string {
  if (typeof document === "undefined") return "";
  const container: Element | null =
    root ??
    document.querySelector<HTMLElement>("[data-readaloud]") ??
    document.getElementById("main-content");
  if (!container) return "";
  const parts: string[] = [];
  collectText(container, parts);
  const text = parts.join(" ").replace(/\s+/g, " ").trim();
  if (text.length <= READABLE_MAX_CHARS) return text;
  return `${text.slice(0, READABLE_MAX_CHARS).trimEnd()}...`;
}
