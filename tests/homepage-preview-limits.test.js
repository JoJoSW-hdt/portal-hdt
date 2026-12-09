import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const content = readFileSync(new URL("../src/components/PublicPortalContent.jsx", import.meta.url), "utf8");
const community = readFileSync(new URL("../src/CommunityPosts.jsx", import.meta.url), "utf8");
const home = readFileSync(new URL("../src/components/PublicHomeSections.jsx", import.meta.url), "utf8");

test("homepage community preview is capped at three without changing the community page", () => {
  assert.match(content, /view === "home"[\s\S]*?previewLimit=\{3\}/);
  assert.match(community, /previewLimit \?\? Math\.max\(posts\.length,PAGE_SIZE\)/);
  assert.match(community, /previewLimit===null&&hasMore/);
  assert.match(content, /view === "community"[\s\S]*?<CommunityPosts[^>]*onMessage=\{setMessage\}\/>/);
});

test("homepage hides the events section when there are no active published events", () => {
  assert.match(home, /publishedEvents\.length > 0 &&/);
  assert.match(home, /getUpcomingEvents\(events\)/);
  assert.match(home, /publishedEvents\.slice\(0,3\)/);
});
