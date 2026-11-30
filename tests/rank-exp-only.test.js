import test from "node:test";
import assert from "node:assert/strict";
import { saveCommunityRank } from "../src/lib/founderAdminActions.js";

test("community rank saves only the EXP threshold and forces legacy days to zero", async () => {
  let call;
  const supabase = { rpc: async (...args) => { call = args; return { error: null }; } };
  await saveCommunityRank(supabase, null, {
    name: "Explorador", description: "Rank por EXP", color: "#22AA55",
    sort_order: 2, min_exp: 500, active: true,
  });
  assert.equal(call[0], "admin_save_community_rank");
  assert.equal(call[1].p_min_days, 0);
  assert.equal(call[1].p_min_exp, 500);
});
