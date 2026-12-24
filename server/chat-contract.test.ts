import { describe, expect, it } from "vitest";
import { chatAnswerResponse, parseChatRequest, parseSubscribeRequest } from "./chat-contract";

describe("AI contract message/answer", () => {
  it("accepts the canonical message shape", () => {
    expect(parseChatRequest({ message: "مرحبا", language: "ar" })).toEqual({
      message: "مرحبا",
      language: "ar",
      history: [],
    });
  });

  it("accepts legacy prompt and messages[] shapes", () => {
    expect(parseChatRequest({ prompt: "hello" })?.message).toBe("hello");
    const parsed = parseChatRequest({
      messages: [
        { role: "user", content: "first" },
        { role: "assistant", content: "reply" },
        { role: "user", content: "second" },
      ],
    });
    expect(parsed?.message).toBe("second");
    expect(parsed?.history).toEqual([
      { role: "user", content: "first" },
      { role: "assistant", content: "reply" },
    ]);
  });

  it("rejects empty requests and caps length", () => {
    expect(parseChatRequest({})).toBeNull();
    expect(parseChatRequest({ messages: [{ role: "assistant", content: "x" }] })).toBeNull();
    expect(parseChatRequest({ message: "x".repeat(2000) })?.message).toHaveLength(1400);
  });

  it("answers with answer plus reply/content aliases", () => {
    expect(chatAnswerResponse("ok")).toEqual({
      success: true,
      answer: "ok",
      reply: "ok",
      content: "ok",
    });
  });
});

describe("newsletter consent contract", () => {
  it("requires explicit consent before storage", () => {
    expect(parseSubscribeRequest({ email: "a@example.com" })).toEqual({
      error: "consent_required",
      status: 400,
    });
    expect(parseSubscribeRequest({ email: "a@example.com", consent: "yes" })).toEqual({
      error: "consent_required",
      status: 400,
    });
  });

  it("accepts consented valid emails and rejects invalid ones", () => {
    expect(
      parseSubscribeRequest({ email: " A@Example.com ", marketingConsent: true }),
    ).toMatchObject({ email: "a@example.com" });
    expect(parseSubscribeRequest({ email: "nope", consent: true })).toEqual({
      error: "invalid_email",
      status: 400,
    });
  });
});
