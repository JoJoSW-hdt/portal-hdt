import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const game = readFileSync(
  new URL("../src/components/MusouGame.jsx", import.meta.url),
  "utf8",
);

test("Musou combat becomes available again after respawning", () => {
  assert.match(game, /respawnUntil:0/);
  assert.match(game, /s\.defeated&&now>=s\.respawnUntil/);
  assert.match(game, /now<s\.respawnUntil/);
  assert.match(game, /s\.respawnUntil=now\+1400/);
});

test("Musou enemies scale rewards and durability by biome", () => {
  assert.match(game, /const tier=region/);
  assert.match(game, /hp=3\+tier\*2/);
  assert.match(game, /xpReward:18\+tier\*14/);
  assert.match(game, /goldReward:4\+tier\*3/);
  assert.match(game, /tier,hp,maxHp:hp/);
});

test("Minimap player marker uses the same full-height scale as world markers", () => {
  assert.match(game, /24\+\(s\.y\/WORLD\.h\)\*54-2/);
});

test("Musou level-ups improve maximum health and restore some HP", () => {
  assert.match(game, /while\(s\.xp>=s\.level\*120\)/);
  assert.match(game, /s\.maxHp\+=12/);
  assert.match(game, /s\.hp=Math\.min\(s\.maxHp,s\.hp\+30\)/);
});
