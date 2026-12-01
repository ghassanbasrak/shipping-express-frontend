export async function receiptFormat(blob: Blob, url: string) {
  const bytes = new Uint8Array(await blob.slice(0, 12).arrayBuffer());
  const magic = String.fromCharCode(...bytes);
  const detected = magic.startsWith("%PDF-")
    ? "application/pdf"
    : bytes[0] === 0x89 && magic.slice(1, 4) === "PNG"
      ? "image/png"
      : bytes[0] === 0xff && bytes[1] === 0xd8
        ? "image/jpeg"
        : magic.startsWith("GIF8")
          ? "image/gif"
          : magic.startsWith("RIFF") && magic.slice(8, 12) === "WEBP"
            ? "image/webp"
            : blob.type.split(";")[0];
  const extensions: Record<string, string> = {
    "application/pdf": "pdf",
    "image/png": "png",
    "image/jpeg": "jpg",
    "image/gif": "gif",
    "image/webp": "webp",
  };
  const path = new URL(url, "https://receipt.invalid").pathname;
  const suffix = path.match(/\.([a-z0-9]{1,8})$/i)?.[1]?.toLowerCase();
  return {
    mime: detected,
    extension: extensions[detected] || suffix || "bin",
    preview:
      detected === "application/pdf"
        ? "pdf"
        : detected in extensions
          ? "image"
          : "none",
  };
}
