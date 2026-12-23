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

  it("neutralises HTML injection in the URL", () => {
    const out = sellerUrl('https://www.amazon.com/s?k="><script>alert(1)</script>');
    expect(out).not.toContain('"><script>');
    expect(out).toContain("%22%3E%3Cscript%3E");
  });
});
