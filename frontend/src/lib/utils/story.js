// Keep the journal day consistent with the calendar filter and its SQLite date.
export function formatDate(value, month = "short") {
  const date = new Date(String(value).slice(0, 10) + "T00:00:00Z");
  if (Number.isNaN(date.valueOf())) return "";
  return date.toLocaleDateString("en-NZ", { day: "numeric", month, year: "numeric", timeZone: "UTC" });
}

export function getExcerpt(content = "") {
    return content
      .replace(/<\/(p|li|h[1-6])>/gi, " ")
      .replace(/<br\s*\/?>/gi, " ")
      .replace(/<[^>]*>/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/\s+/g, " ")
      .trim();
  }
