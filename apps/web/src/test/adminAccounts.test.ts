import { describe, expect, it } from "vitest";
import { ADMIN_USER_BULK_MAX } from "@socrates/contract";
import { parseAccountRows } from "../lib/adminAccounts";

describe("parseAccountRows (admin bulk CSV paste, #800)", () => {
  it("parses name,email rows and trims whitespace, skipping blank lines", () => {
    const parsed = parseAccountRows("\n王小明 , ming@example.edu \n\n陳小華,hua@example.edu\n");
    expect(parsed.rows).toEqual([
      { name: "王小明", email: "ming@example.edu" },
      { name: "陳小華", email: "hua@example.edu" },
    ]);
    expect(parsed.rowLines).toEqual([2, 4]);
    expect(parsed.invalidLines).toEqual([]);
  });

  it("accepts an optional third password column and rejects extra or empty password fields", () => {
    const parsed = parseAccountRows("王小明,ming@example.edu,Pw7qx9Kz2Vt!mQe\n陳小華,hua@example.edu,\n");
    expect(parsed.rows).toEqual([{ name: "王小明", email: "ming@example.edu", password: "Pw7qx9Kz2Vt!mQe" }]);
    expect(parsed.rowLines).toEqual([1]);
    expect(parsed.invalidLines).toEqual([2]);
  });

  it("marks lines with too few or too many columns as invalid", () => {
    const parsed = parseAccountRows("王小明\n王小明,ming@example.edu,extra,more\n陳小華,hua@example.edu\n");
    expect(parsed.rows).toEqual([{ name: "陳小華", email: "hua@example.edu" }]);
    expect(parsed.rowLines).toEqual([3]);
    expect(parsed.invalidLines).toEqual([1, 2]);
  });

  it("marks malformed emails and short passwords as invalid, lowercasing valid emails", () => {
    const parsed = parseAccountRows("王小明,not-an-email\n陳小華,hua@example.edu,short\n林小英,lin@example.edu");
    expect(parsed.rows).toEqual([{ name: "林小英", email: "lin@example.edu" }]);
    expect(parsed.rowLines).toEqual([3]);
    expect(parsed.invalidLines).toEqual([1, 2]);
  });

  it("handles CRLF line endings", () => {
    const parsed = parseAccountRows("王小明,ming@example.edu\r\n陳小華,hua@example.edu\r\n");
    expect(parsed.rows).toHaveLength(2);
    expect(parsed.invalidLines).toEqual([]);
  });

  it("returns nothing for blank input", () => {
    expect(parseAccountRows("")).toEqual({ rows: [], rowLines: [], invalidLines: [] });
    expect(parseAccountRows("   \n \n").rows).toEqual([]);
  });

  it("keeps parsing beyond the server bulk limit so the UI can block oversized batches", () => {
    const lines = Array.from({ length: ADMIN_USER_BULK_MAX + 5 }, (_, i) => `u${i},u${i}@example.edu`).join("\n");
    const parsed = parseAccountRows(lines);
    expect(parsed.rows).toHaveLength(ADMIN_USER_BULK_MAX + 5);
    expect(parsed.invalidLines).toEqual([]);
  });
});
