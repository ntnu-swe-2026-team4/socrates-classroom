import { describe, expect, it } from "vitest";
import { storedReportsOf } from "../src/report-store";

describe("stored reports shared by reads and retries (#672)", () => {
  const teacher = { topicTitle: "topic", classReport: null };
  const expected = { teacher, students: {} };

  it("accepts legacy and versioned reports even without a class summary", () => {
    expect(storedReportsOf({ teacher_report: JSON.stringify(teacher), student_reports: "{}" })).toEqual(expected);
    expect(
      storedReportsOf({
        teacher_report: JSON.stringify({ v: 1, data: teacher }),
        student_reports: JSON.stringify({ v: 1, data: {} }),
      }),
    ).toEqual(expected);
  });

  it.each([null, "{", '{"nope":1}', '{"v":1,"data":{}}'])("tolerates an unreadable teacher payload %#", (raw) => {
    expect(storedReportsOf({ teacher_report: raw, student_reports: "{}" })).toEqual({
      teacher: undefined,
      students: {},
    });
  });

  it.each([null, "{", '{"p":{}}', '{"v":1,"data":{"p":{}}}'])("rejects an unreadable student payload %#", (raw) => {
    expect(storedReportsOf({ teacher_report: JSON.stringify(teacher), student_reports: raw })).toEqual({
      teacher,
      students: undefined,
    });
  });
});
