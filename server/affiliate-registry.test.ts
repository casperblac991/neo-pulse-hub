import { afterEach, describe, expect, it } from "vitest";
import {
  affiliateDisclosure,
  buildAffiliateLink,
  getAffiliateProgram,
  listAffiliatePrograms,
} from "./affiliate-registry";

describe("affiliate registry", () => {
  it("lists only explicitly configured programs", () => {
    const programs = listAffiliatePrograms();
    expect(programs.length).toBeGreaterThanOrEqual(3);
    expect(programs.every(program => program.requiresApproval)).toBe(true);
    expect(programs.every(program => program.status === "pending_approval")).toBe(true);
  });

  it("finds a known program", () => {
    expect(getAffiliateProgram("amazon-associates")?.officialUrl).toContain("amazon");
    expect(getAffiliateProgram("not-a-network")).toBeUndefined();
  });

  it("does not invent tracking links before approval and credentials", () => {
    expect(buildAffiliateLink("amazon-associates", "https://amazon.example/item")).toBeNull();
    expect(buildAffiliateLink("not-a-network", "https://example.com/item")).toBeNull();
    expect(buildAffiliateLink("amazon-associates", "javascript:alert(1)")).toBeNull();
  });

  describe("approved networks enforce exact seller hosts", () => {
    const keys = ["AFFILIATE_APPROVED_NETWORKS", "AMAZON_ASSOCIATE_TAG", "ALIEXPRESS_PUBLISHER_ID", "EBAY_CAMPAIGN_ID"];
    afterEach(() => keys.forEach(k => delete process.env[k]));
    const approve = () => {
      process.env.AFFILIATE_APPROVED_NETWORKS = "amazon-associates,aliexpress,ebay-partner-network";
      process.env.AMAZON_ASSOCIATE_TAG = "neopulsehub09-20";
      process.env.ALIEXPRESS_PUBLISHER_ID = "pub123";
      process.env.EBAY_CAMPAIGN_ID = "camp123";
    };

    it("builds valid Amazon/AliExpress links and preserves UTM", () => {
      approve();
      const amz = buildAffiliateLink("amazon-associates", "https://www.amazon.com/s?k=x&utm_source=Neo");
      expect(amz).toContain("tag=neopulsehub09-20");
      expect(amz).toContain("utm_source=Neo");
      // s.click input only: raw www.aliexpress.com is rejected, never wrapped.
      expect(buildAffiliateLink("aliexpress", "https://www.aliexpress.com/wholesale?SearchText=x"))
        .toBeNull();
      expect(buildAffiliateLink("aliexpress", "https://s.click.aliexpress.com/e/_x"))
        .toBe("https://s.click.aliexpress.com/e/_x");
    });

    it("rejects disallowed domains and unregistered networks", () => {
      approve();
      expect(buildAffiliateLink("amazon-associates", "https://www.amazon.com.evil.example/s?k=x")).toBeNull();
      expect(buildAffiliateLink("amazon-associates", "https://evil.example/item")).toBeNull();
      expect(buildAffiliateLink("aliexpress", "https://evil.example/item")).toBeNull();
      expect(buildAffiliateLink("ebay-partner-network", "https://www.ebay.com/itm/1")).toBeNull();
    });

    it("rejects credentials/ports and forces our Amazon tag", () => {
      approve();
      expect(buildAffiliateLink("amazon-associates", "https://user:pass@www.amazon.com/s?k=x")).toBeNull();
      expect(buildAffiliateLink("amazon-associates", "https://www.amazon.com:8443/s?k=x")).toBeNull();
      expect(buildAffiliateLink("aliexpress", "https://user@s.click.aliexpress.com/e/_x")).toBeNull();
      expect(buildAffiliateLink("aliexpress", "https://s.click.aliexpress.com:8443/e/_x")).toBeNull();
      const forced = buildAffiliateLink(
        "amazon-associates",
        "https://www.amazon.com/s?k=x&tag=foreign-20&utm_source=Neo",
      );
      expect(forced).toContain("tag=neopulsehub09-20");
      expect(forced).not.toContain("foreign-20");
      expect(forced).toContain("utm_source=Neo");
    });

    it("preserves exact https link.amazon links unchanged", () => {
      approve();
      expect(buildAffiliateLink("amazon-associates", "https://link.amazon/B0fv3rBbM"))
        .toBe("https://link.amazon/B0fv3rBbM");
      expect(buildAffiliateLink("amazon-associates", "http://link.amazon/B0fv3rBbM")).toBeNull();
      expect(buildAffiliateLink("amazon-associates", "https://link.amazon.evil.example/x")).toBeNull();
      expect(buildAffiliateLink("amazon-associates", "https://user@link.amazon/x")).toBeNull();
      expect(buildAffiliateLink("amazon-associates", "https://link.amazon:8443/x")).toBeNull();
      expect(buildAffiliateLink("aliexpress", "https://link.amazon/B0fv3rBbM")).toBeNull();
    });

    it("neutralises HTML injection in destinations/credentials", () => {
      approve();
      const out = buildAffiliateLink("amazon-associates", 'https://www.amazon.com/s?k="><script>alert(1)</script>');
      expect(out).not.toContain('"><script>');
      process.env.ALIEXPRESS_PUBLISHER_ID = 'x"><script>';
      expect(buildAffiliateLink("aliexpress", "https://www.aliexpress.com/wholesale?SearchText=x")).toBeNull();
    });
  });

  it("provides an explicit disclosure", () => {
    expect(affiliateDisclosure).toContain("عمولة");
  });
});
