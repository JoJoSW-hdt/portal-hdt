import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const release = "v1.2.0";
const url = `https://github.com/OpenLF2/OpenLF2/releases/download/${release}/OpenLF2-Web.zip`;
const expectedSha256 = "4336977c64a6c2674ae33a3a0a32807ce2ecaa68c9cec5f1a06ae52e6481af38";
const outputDir = resolve("public/openlf2");
const tempDir = mkdtempSync(join(tmpdir(), "hdt-openlf2-"));

try {
  console.log(`Downloading the official OpenLF2 ${release} browser build…`);
  const response = await fetch(url, { redirect: "follow" });
  if (!response.ok) throw new Error(`OpenLF2 download failed: HTTP ${response.status}`);
  const archive = Buffer.from(await response.arrayBuffer());
  const digest = createHash("sha256").update(archive).digest("hex");
  if (digest !== expectedSha256) {
    throw new Error(`OpenLF2 checksum mismatch: expected ${expectedSha256}, received ${digest}`);
  }

  const archivePath = join(tempDir, "OpenLF2-Web.zip");
  writeFileSync(archivePath, archive);
  rmSync(outputDir, { recursive: true, force: true });
  mkdirSync(outputDir, { recursive: true });
  execFileSync("unzip", ["-q", archivePath, "-d", outputDir]);

  for (const file of ["index.html", "installer-store.js", "openlf2.js", "openlf2.wasm", "openlf2.data", "licenses/THIRD-PARTY-NOTICES.md"]) {
    try { readFileSync(join(outputDir, file)); }
    catch { throw new Error(`OpenLF2 release bundle is incomplete: missing ${file}`); }
  }
  console.log(`OpenLF2 ${release} verified and staged in public/openlf2 (${archive.length} bytes).`);
} finally {
  rmSync(tempDir, { recursive: true, force: true });
}
