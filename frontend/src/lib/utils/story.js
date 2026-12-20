// Keep the journal day consistent with the calendar filter and its SQLite date.
export function formatDate(value, month = "short") {
  const date = new Date(String(value).slice(0, 10) + "T00:00:00Z");
  if (Number.isNaN(date.valueOf())) return "";
  return date.toLocaleDateString("en-NZ", { day: "numeric", month, year: "numeric", timeZone: "UTC" });
}

// Decode escaped story text once, so a literal "&lt;" typed by an author stays "&lt;".
export function decodeHtmlEntities(text = "") {
  return String(text)
    .replace(/&#x([0-9a-f]+);/gi, (match, code) => {
      const point = parseInt(code, 16);
      return Number.isFinite(point) && point <= 0x10ffff ? String.fromCodePoint(point) : match;
    })
    .replace(/&#(\d+);/g, (match, code) => {
      const point = Number(code);
      return Number.isFinite(point) && point <= 0x10ffff ? String.fromCodePoint(point) : match;
    })
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&");
}

export function getExcerpt(content = "") {
    return decodeHtmlEntities(
      content
        .replace(/<\/(p|li|h[1-6])>/gi, " ")
        .replace(/<br\s*\/?>/gi, " ")
        .replace(/<[^>]*>/g, " ")
    )
      .replace(/\s+/g, " ")
      .trim();
  }

// Turn stored story HTML (<p>escaped<br>escaped</p>) back into the plain text the editor saves.
export function htmlToPlainText(content = "") {
  return decodeHtmlEntities(
    String(content)
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/p>\s*<p[^>]*>/gi, "\n\n")
      .replace(/<[^>]*>/g, "")
  ).trim();
}
