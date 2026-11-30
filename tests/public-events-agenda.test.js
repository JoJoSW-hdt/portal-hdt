import test from "node:test";
import assert from "node:assert/strict";
import { getUpcomingEvents } from "../src/lib/eventSchedule.js";

test("public agenda keeps future and ongoing published events only", () => {
  const now = new Date("2026-11-30T12:00:00.000Z");
  const events = [
    { id: "future", status: "published", starts_at: "2026-12-01T12:00:00.000Z", ends_at: null },
    { id: "ongoing", status: "published", starts_at: "2026-11-30T10:00:00.000Z", ends_at: "2026-11-30T14:00:00.000Z" },
    { id: "past", status: "published", starts_at: "2026-11-28T10:00:00.000Z", ends_at: "2026-11-28T14:00:00.000Z" },
    { id: "draft", status: "draft", starts_at: "2026-12-02T10:00:00.000Z", ends_at: null },
  ];

  assert.deepEqual(
    getUpcomingEvents(events, now).map((event) => event.id),
    ["future", "ongoing"],
  );
});
