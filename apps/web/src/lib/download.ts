/** Browser-only text download helper with a data-URL fallback for older engines. */

export interface DownloadOptions {
  readonly filename: string;
  readonly content: string;
  readonly mimeType?: string;
}

export function downloadTextFile({
  filename,
  content,
  mimeType = "text/plain;charset=utf-8",
}: DownloadOptions): boolean {
  if (typeof document === "undefined") return false;
  try {
    let href: string;
    let revoke = false;
    let canUseBlobUrl = false;
    try {
      canUseBlobUrl =
        typeof URL !== "undefined" &&
        typeof URL.createObjectURL === "function" &&
        typeof URL.revokeObjectURL === "function";
    } catch {
      canUseBlobUrl = false;
    }
    if (canUseBlobUrl) {
      href = URL.createObjectURL(new Blob([content], { type: mimeType }));
      revoke = true;
    } else {
      const dataType = mimeType.includes("charset=") ? mimeType : `${mimeType};charset=utf-8`;
      href = `data:${dataType},${encodeURIComponent(content)}`;
    }
    const anchor = document.createElement("a");
    anchor.href = href;
    anchor.download = filename;
    anchor.rel = "noopener";
    anchor.style.display = "none";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    if (revoke) {
      const blobUrl = href;
      setTimeout(() => {
        try {
          URL.revokeObjectURL(blobUrl);
        } catch {
          // Ignore revoke errors after the download starts.
        }
      }, 1000);
    }
    return true;
  } catch {
    return false;
  }
}
