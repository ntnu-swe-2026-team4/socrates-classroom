import { LANGUAGES } from "@socrates/contract";
import { describe, expect, it } from "vitest";
import {
  bindBtw,
  parseBinding,
  parseSocketAttachment,
  parseSocketIdentity,
  parseSocketLang,
  serializeAttachment,
  sessionOf,
  UNBOUND,
} from "../src/ws/connection-state";
import { ROOT_SESSION } from "agents/harness/pi";

describe("parseSocketLang", () => {
  it.each(LANGUAGES)("accepts $locale from the application language list", ({ locale, lang }) => {
    expect(parseSocketLang(locale)).toBe(lang);
    expect(parseSocketLang(lang)).toBe(lang);
  });

  it("resolves regional tags without falling back on unknown or malformed values", () => {
    expect(parseSocketLang("JA-Jpan-JP")).toBe("ja");
    expect(parseSocketLang("zh-Hant")).toBe("zh");
    expect(parseSocketLang("es-AR")).toBe("es");
    expect(parseSocketLang("de-DE")).toBe("de");
    expect(parseSocketLang("fr-FR")).toBe("fr");
    expect(parseSocketLang("pt-BR")).toBe("pt");
    expect(parseSocketLang("ko-KR")).toBe("ko");
    expect(parseSocketLang("th-TH")).toBe("th");
    for (const value of [null, "", "it", "english", "ja-", "en_US", "es;q=0", "ja,en"]) {
      expect(parseSocketLang(value)).toBeUndefined();
    }
  });
});

describe("parseSocketIdentity", () => {
  it("parses the tagged union", () => {
    expect(parseSocketIdentity({ kind: "guest", participantId: "p1" })).toEqual({ kind: "guest", participantId: "p1" });
    expect(
      parseSocketIdentity({
        kind: "member",
        userId: "u1",
        participantId: "p1",
        version: 3,
        expiresAt: 1_700_000_000_000,
        maySubmit: true,
      }),
    ).toEqual({
      kind: "member",
      userId: "u1",
      participantId: "p1",
      version: 3,
      expiresAt: 1_700_000_000_000,
      maySubmit: true,
    });
  });

  it("parses legacy flat attachments: userId null + version null means guest", () => {
    expect(parseSocketIdentity({ userId: null, participantId: "p1", version: null })).toEqual({
      kind: "guest",
      participantId: "p1",
    });
  });

  it("rejects legacy flat member attachments (no capability flag) instead of guessing", () => {
    expect(parseSocketIdentity({ userId: "u1", participantId: "p1", version: 2 })).toBeNull();
  });

  it("rejects a member without a finite session expiry instead of guessing", () => {
    expect(
      parseSocketIdentity({ kind: "member", userId: "u1", participantId: "p1", version: 2, maySubmit: true }),
    ).toBeNull();
    expect(
      parseSocketIdentity({
        kind: "member",
        userId: "u1",
        participantId: "p1",
        version: 2,
        expiresAt: Number.NaN,
        maySubmit: true,
      }),
    ).toBeNull();
  });

  it("rejects malformed shapes instead of trusting them", () => {
    expect(parseSocketIdentity(null)).toBeNull();
    expect(parseSocketIdentity("member")).toBeNull();
    expect(parseSocketIdentity({ kind: "member", userId: "u1", participantId: "p1", version: null })).toBeNull();
    expect(parseSocketIdentity({ kind: "member", userId: null, participantId: "p1", version: 1 })).toBeNull();
    expect(parseSocketIdentity({ userId: "u1", participantId: "p1", version: 1.5 })).toBeNull();
    expect(parseSocketIdentity({ userId: "u1", version: 1 })).toBeNull();
    expect(parseSocketIdentity({ kind: "guest" })).toBeNull();
  });
});

describe("SessionBinding", () => {
  it("distinguishes unbound, bound root, and btw sessions", () => {
    expect(parseBinding(undefined)).toEqual(UNBOUND);
    expect(parseBinding(ROOT_SESSION)).toEqual({ kind: "root" });
    expect(parseBinding("42")).toEqual({ kind: "btw", session: "42" });
  });

  it("resolves the session id per binding", () => {
    expect(sessionOf(UNBOUND)).toBe(ROOT_SESSION);
    expect(sessionOf({ kind: "root" })).toBe(ROOT_SESSION);
    expect(sessionOf({ kind: "btw", session: "42" })).toBe("42");
  });

  it("bindBtw is the only transition and never returns to unbound or root", () => {
    const bound = bindBtw("42");
    expect(bound).toEqual({ kind: "btw", session: "42" });
    expect(bindBtw("43")).toEqual({ kind: "btw", session: "43" });
    const round = JSON.parse(JSON.stringify(bound)) as { kind: string };
    expect(round.kind).toBe("btw");
  });
});

describe("SocketAttachment persistence", () => {
  it("round-trips a member bound to a btw session with a notified failure", () => {
    const attachment = {
      identity: {
        kind: "member",
        userId: "u1",
        participantId: "p1",
        version: 7,
        expiresAt: 1_700_000_000_000,
        maySubmit: true,
      },
      binding: { kind: "btw", session: "42" },
      notifiedRunFailure: "job-9",
    } as const;
    const parsed = parseSocketAttachment(serializeAttachment(attachment));
    expect(parsed).toEqual(attachment);
  });

  it("omits the session key when unbound and restores it as unbound", () => {
    const attachment = { identity: { kind: "guest", participantId: "p1" }, binding: UNBOUND } as const;
    const wire = serializeAttachment(attachment);
    expect(wire).toEqual({ auth: { kind: "guest", participantId: "p1" } });
    expect(parseSocketAttachment(wire)).toEqual(attachment);
  });

  it("parses persisted shapes into the tagged model", () => {
    const persisted = {
      auth: {
        kind: "member",
        userId: "u1",
        participantId: "p1",
        version: 4,
        expiresAt: 1_700_000_000_000,
        maySubmit: true,
      },
      session: "42",
      notifiedRunFailure: "job-1",
    };
    expect(parseSocketAttachment(persisted)).toEqual({
      identity: {
        kind: "member",
        userId: "u1",
        participantId: "p1",
        version: 4,
        expiresAt: 1_700_000_000_000,
        maySubmit: true,
      },
      binding: { kind: "btw", session: "42" },
      notifiedRunFailure: "job-1",
    });
    expect(parseSocketAttachment({ auth: { userId: null, participantId: "p1", version: null } })).toEqual({
      identity: { kind: "guest", participantId: "p1" },
      binding: UNBOUND,
    });
    expect(parseSocketAttachment({ auth: { userId: "u1", participantId: "p1", version: 4 } })).toBeNull();
    expect(
      parseSocketAttachment({
        auth: { kind: "member", userId: "u1", participantId: "p1", version: 4, maySubmit: true },
      }),
    ).toBeNull();
  });

  it("rejects payloads without a parsable identity", () => {
    expect(parseSocketAttachment(null)).toBeNull();
    expect(parseSocketAttachment({})).toBeNull();
    expect(parseSocketAttachment({ auth: { userId: "u1" } })).toBeNull();
    expect(parseSocketAttachment({ auth: { userId: "u1", participantId: "p1", version: "x" } })).toBeNull();
  });
});
