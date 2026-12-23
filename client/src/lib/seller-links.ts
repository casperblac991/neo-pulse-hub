/* Strict seller links for React surfaces: https + exact catalog hosts only.
   Mirrors scripts/affiliate-links.js (sellerUrl). React escapes the href
   attribute; this validator decides whether a link may render at all. */
const HOSTS: Record<string, string> = {
  amazon: "www.amazon.com",
  aliexpress: "s.click.aliexpress.com",
};

export function sellerUrl(
  value: unknown,
  network?: "amazon" | "aliexpress",
): string | null {
  let url: URL;
  try {
    url = new URL(String(value ?? ""));
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
  const host = url.hostname.toLowerCase();
  const found = Object.keys(HOSTS).find((id) => HOSTS[id] === host);
  if (!found || (network && found !== network)) return null;
  if (found === "amazon") {
    url.searchParams.set("tag", "neopulsehub09-20"); // force our tag, preserve UTM
  }
  return url.toString();
}
