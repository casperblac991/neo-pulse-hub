import { describe, expect, it } from "vitest";
import { sellerUrl } from "./seller-links";

describe("React sellerUrl", () => {
  it("accepts valid Amazon/AliExpress hosts, adds tag, preserves UTM", () => {
    expect(sellerUrl("https://www.amazon.com/s?k=x&utm_source=Neo")).toContain(
      "tag=neopulsehub09-20",
    );
    expect(sellerUrl("https://www.amazon.com/s?k=x&utm_source=Neo")).toContain(
      "utm_source=Neo",
    );
    expect(sellerUrl("https://s.click.aliexpress.com/e/_x")).toContain(
      "s.click.aliexpress.com",
    );
  });

  it("rejects disallowed domains and schemes", () => {
    expect(sellerUrl("https://www.amazon.com.evil.example/s?k=x")).toBeNull();
    expect(sellerUrl("https://www.aliexpress.com/wholesale")).toBeNull();
    expect(sellerUrl("https://evil.example/?u=amazon.com")).toBeNull();
    expect(sellerUrl("http://www.amazon.com/s?k=x")).toBeNull();
    expect(sellerUrl("javascript:alert(1)")).toBeNull();
    expect(sellerUrl("https://s.click.aliexpress.com/e/_x", "amazon")).toBeNull();
  });

  it("rejects credentials and non-standard ports, forces our tag", () => {
    expect(sellerUrl("https://user:pass@www.amazon.com/s?k=x")).toBeNull();
    expect(sellerUrl("https://www.amazon.com:8443/s?k=x")).toBeNull();
    expect(sellerUrl("https://user@s.click.aliexpress.com/e/_x")).toBeNull();
    expect(sellerUrl("https://s.click.aliexpress.com:8443/e/_x")).toBeNull();
    const forced = sellerUrl(
      "https://www.amazon.com/s?k=x&tag=foreign-20&utm_source=Neo",
    );
    expect(forced).toContain("tag=neopulsehub09-20");
    expect(forced).not.toContain("foreign-20");
    expect(forced).toContain("utm_source=Neo");
  });

  it("preserves exact https link.amazon links unchanged", () => {
    expect(sellerUrl("https://link.amazon/B0fv3rBbM")).toBe(
      "https://link.amazon/B0fv3rBbM",
    );
    expect(sellerUrl("https://link.amazon/B0fv3rBbM?utm_source=Neo", "amazon")).toBe(
      "https://link.amazon/B0fv3rBbM?utm_source=Neo",
    );
    expect(sellerUrl("https://link.amazon/B0fv3rBbM", "aliexpress")).toBeNull();
    expect(sellerUrl("http://link.amazon/B0fv3rBbM")).toBeNull();
    expect(sellerUrl("https://link.amazon.evil.example/B0fv3rBbM")).toBeNull();
    expect(sellerUrl("https://user@link.amazon/B0fv3rBbM")).toBeNull();
    expect(sellerUrl("https://link.amazon:8443/B0fv3rBbM")).toBeNull();
  });

  it("neutralises HTML injection in the URL", () => {
    const out = sellerUrl('https://www.amazon.com/s?k="><script>alert(1)</script>');
    expect(out).not.toContain('"><script>');
    expect(out).toContain("%22%3E%3Cscript%3E");
  });
});
