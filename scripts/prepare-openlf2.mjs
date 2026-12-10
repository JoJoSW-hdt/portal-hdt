import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const releaseBase = "https://github.com/JoJoSW-hdt/OpenLF2hdt/releases/download/web-latest";
const bundleUrl = `${releaseBase}/OpenLF2-Web.zip`;
const checksumUrl = `${releaseBase}/OpenLF2-Web.zip.sha256`;
const outputDir = resolve("public/openlf2");
const tempDir = mkdtempSync(join(tmpdir(), "hdt-openlf2-"));

try {
  console.log("Downloading the verified WebAssembly build from JoJoSW-hdt/OpenLF2hdt…");
  const [bundleResponse, checksumResponse] = await Promise.all([
    fetch(bundleUrl, { redirect: "follow" }),
    fetch(checksumUrl, { redirect: "follow" })
  ]);
  if (!bundleResponse.ok) {
    throw new Error(`OpenLF2 HDT build is not published yet: HTTP ${bundleResponse.status}. Check the OpenLF2hdt WebAssembly workflow.`);
  }
  if (!checksumResponse.ok) throw new Error(`OpenLF2 checksum download failed: HTTP ${checksumResponse.status}`);

  const archive = Buffer.from(await bundleResponse.arrayBuffer());
  const checksumText = await checksumResponse.text();
  const expectedSha256 = checksumText.trim().split(/\\s+/)[0];
  if (!/^[a-f0-9]{64}$/i.test(expectedSha256)) {
    throw new Error("The OpenLF2 release checksum file is invalid.");
  }
  const digest = createHash("sha256").update(archive).digest("hex");
  if (digest !== expectedSha256.toLowerCase()) {
    throw new Error(`OpenLF2 checksum mismatch: expected ${expectedSha256}, received ${digest}`);
  }

  const archivePath = join(tempDir, "OpenLF2-Web.zip");
  writeFileSync(archivePath, archive);
  rmSync(outputDir, { recursive: true, force: true });
  mkdirSync(outputDir, { recursive: true });
  execFileSync("unzip", ["-q", archivePath, "-d", outputDir]);

  for (const file of [
    "index.html",
    "installer-store.js",
    "openlf2.js",
    "openlf2.wasm",
    "openlf2.data",
    "licenses/LICENSE-OpenLF2.txt",
    "licenses/THIRD-PARTY-NOTICES.md"
  ]) {
    try { readFileSync(join(outputDir, file)); }
    catch { throw new Error(`OpenLF2 HDT bundle is incomplete: missing ${file}`); }
  }
  console.log(`OpenLF2 HDT build verified and staged in public/openlf2 (${archive.length} bytes).`);
} finally {
  rmSync(tempDir, { recursive: true, force: true });
}
