import test from "node:test";
import assert from "node:assert/strict";
import { usePortalPermissions } from "../src/hooks/usePortalPermissions.js";
import { resolveNewsPublishedAt } from "../src/lib/newsSchedule.js";
import { fetchAuthenticatedProfile } from "../src/lib/profileData.js";
import { getUpcomingEvents } from "../src/lib/eventSchedule.js";

test("pending and suspended profiles receive no administrative permissions", () => {
  for (const status of ["pending", "suspended", "rejected"]) {
    const access = usePortalPermissions({ id: "member-1", role: "founder", status });
    assert.equal(access.canEnterAdmin, false);
    assert.equal(access.canPublish, false);
    assert.equal(access.canGrantExp, false);
  }
});

test("Moderador receives the full operational administration toolkit", () => {
  const access = usePortalPermissions({ id: "moderator-1", role: "moderator", status: "approved" });
  assert.equal(access.isAdmin, true);
  assert.equal(access.isFounder, false);
  assert.equal(access.isModerator, true);
  assert.equal(access.canApprove, true);
  assert.equal(access.canGrant, true);
  assert.equal(access.canGrantExp, true);
  assert.equal(access.canPublish, true);
  assert.equal(access.canManageEvents, true);
  assert.equal(access.canEnterAdmin, true);
});

test("legacy administrative roles are not accepted by the simplified interface", () => {
  for (const role of ["staff", "admin", "organizer"]) {
    const access = usePortalPermissions({ id: "legacy-1", role, status: "approved" });
    assert.equal(access.isAdmin, false);
    assert.equal(access.canPublish, false);
    assert.equal(access.canManageEvents, false);
  }
});

test("clearing a future news schedule changes it to immediate publication", () => {
  const now = new Date("2026-11-27T12:00:00.000Z");
  const scheduled = { status: "published", published_at: "2026-12-01T12:00:00.000Z" };
  assert.equal(resolveNewsPublishedAt("", scheduled, now), null);
});

test("editing already-published news preserves its original publication date", () => {
  const now = new Date("2026-11-27T12:00:00.000Z");
  const published = { status: "published", published_at: "2026-11-20T12:00:00.000Z" };
  assert.equal(resolveNewsPublishedAt("", published, now), published.published_at);
});

test("a new schedule is converted to UTC ISO time", () => {
  const value = resolveNewsPublishedAt("2026-12-01T09:30", null);
  assert.match(value, /^2026-12-01T/);
});

test("missing profile data returns a recoverable error instead of dereferencing null", async () => {
  const supabase = {
    from() {
      return {
        select() { return this; },
        eq() { return this; },
        maybeSingle: async () => ({ data: null, error: { message: "Profile not found" } }),
      };
    },
  };
  const result = await fetchAuthenticatedProfile(supabase, "missing-user");
  assert.equal(result.profile, null);
  assert.equal(result.error.message, "Profile not found");
  assert.equal("staffPermissions" in result, false);
});

test("approved Moderator profile loads without a separate permission matrix", async () => {
  const profile = { id: "moderator-1", status: "approved", role: "moderator", community_rank_id: null };
  const supabase = {
    from(table) {
      const query = {
        select() { return this; },
        eq() { return this; },
        maybeSingle: async () => {
          if (table === "profiles") return { data: profile, error: null };
          if (table === "community_ranks") return { data: null, error: null };
          if (table === "member_exp_balances") return { data: { exp_total: 50 }, error: null };
          throw new Error("Unexpected table: " + table);
        },
      };
      return query;
    },
  };
  const result = await fetchAuthenticatedProfile(supabase, "moderator-1");
  assert.equal(result.profile.role, "moderator");
  assert.equal(result.profile.exp_total, 50);
  assert.equal(result.error, null);
  assert.equal("staffPermissions" in result, false);
});

test("homepage event list includes upcoming and ongoing events but excludes past and drafts", () => {
  const now = new Date("2026-11-27T12:00:00.000Z");
  const events = [
    { id: "past", status: "published", starts_at: "2026-11-20T12:00:00.000Z" },
    { id: "ongoing", status: "published", starts_at: "2026-11-27T10:00:00.000Z", ends_at: "2026-11-27T14:00:00.000Z" },
    { id: "upcoming", status: "published", starts_at: "2026-12-01T12:00:00.000Z" },
    { id: "draft", status: "draft", starts_at: "2026-12-02T12:00:00.000Z" },
    { id: "invalid", status: "published", starts_at: "not-a-date" },
  ];

  assert.deepEqual(
    getUpcomingEvents(events, now).map((event) => event.id),
    ["ongoing", "upcoming"],
  );
});
