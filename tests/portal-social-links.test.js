import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

test("completed daily pass does not reopen the reward popup", () => {
  const component = read("../src/components/DailyBattlePass.jsx");
  assert.match(component, /claimData\|\|\[\]\)\.length\s*<\s*7/);
  assert.match(component, /const completed=claims\.length>=7/);
});

test("social links are editable, saved, and rendered only as safe clickable icons", () => {
  const form = read("../src/components/ProfileEditForm.jsx");
  const actions = read("../src/lib/profileActions.js");
  const preview = read("../src/components/PortalShared.jsx");
  const data = read("../src/lib/portalData.js");
  const migration = read("../supabase/migrations/20261209130000_profile_social_links.sql");

  assert.match(form, /YouTube/);
  assert.match(form, /Instagram/);
  assert.match(actions, /p_social_links:\s*socialLinks/);
  assert.match(preview, /startsWith\("https:\/\/"/);
  assert.match(preview, /target="_blank" rel="noopener noreferrer"/);
  assert.match(data, /social_links/);
  assert.match(migration, /grant select \([\s\S]*social_links[\s\S]*\) on table public\.profiles to anon/i);
  assert.match(migration, /left\(lower\(v_social_url\), 8\) <> 'https:\/\/'/i);
});


test("EXP stays private and social icons appear on public member profiles", () => {
  const shared = read("../src/components/PortalShared.jsx");
  const publicContent = read("../src/components/PublicPortalContent.jsx");

  assert.doesNotMatch(shared, /member\.exp_total/);
  assert.match(shared, /member\.social_links/);
  assert.match(publicContent, /profile\.exp_total/);
  assert.match(publicContent, /view === "myprofile"/);
});
