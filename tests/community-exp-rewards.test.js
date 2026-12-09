import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const sql = readFileSync(new URL("../supabase/migrations/20261209140000_community_post_exp_rewards.sql", import.meta.url), "utf8");

test("community EXP rewards are database-triggered and idempotent", () => {
  assert.match(sql, /after insert on public\.community_posts/i);
  assert.match(sql, /after insert on public\.community_post_reactions/i);
  assert.match(sql, /member_exp_community_activity_once/i);
  assert.match(sql, /on conflict \(member_id, source_type, source_key\)[\s\S]*?do nothing/i);
});

test("only the post author earns post and heart EXP; self-hearts and comments do not", () => {
  assert.match(sql, /new\.author_id, 2, 'community_post'/i);
  assert.match(sql, /v_post_author, 2, 'community_post_heart'/i);
  assert.match(sql, /v_post_author = new\.member_id/i);
  assert.doesNotMatch(sql, /after insert on public\.community_post_comments/i);
});

test("only approved authors receive rewards", () => {
  assert.match(sql, /p\.status = 'approved'/i);
});
