/** Clipboard copy with a synchronous fallback for older browsers and test environments. */

export async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to the selection-based fallback.
  }
  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "true");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const copied = typeof document.execCommand === "function" && document.execCommand("copy");
    document.body.removeChild(textarea);
    return copied;
  } catch {
    return false;
  }
}

/** Extract a dialable number from a free-text helpline string, or null when none is published. */
export function extractPhoneNumber(helpline: string): string | null {
  const match = helpline.match(/\+?\d[\d\s-]{2,}\d/);
  if (!match) return null;
  const raw = match[0].trim();
  const dialable = raw.replace(/[^\d+]/g, "");
  return dialable.replace(/\D/g, "").length >= 3 ? dialable : null;
}
