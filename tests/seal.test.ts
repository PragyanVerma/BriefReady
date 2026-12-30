import { it, expect } from "vitest";
import { mkdtempSync, writeFileSync, rmSync, symlinkSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createHash } from "node:crypto";

it("outputs only a digest for an external eight-row JSON file", () => {
  const dir = mkdtempSync(join(tmpdir(), "briefready-"));
  const file = join(dir, "fixture.json");
  const run = (path: string) =>
    spawnSync(process.execPath, ["scripts/seal.mjs", path], {
      encoding: "utf8",
    });
  try {
    const content =
      JSON.stringify(Array.from({ length: 8 }, (_, i) => ({ test: i }))) + "\n";
    writeFileSync(file, content);
    const result = run(file);
    expect(result.status).toBe(0);
    expect(result.stdout).toBe(
      createHash("sha256").update(content).digest("hex") + "\n",
    );
    expect(result.stderr).toBe("");
    writeFileSync(file, "[]");
    const link = join(dir, "link");
    symlinkSync(resolve("package.json"), link);
    for (const path of [file, link, "package.json"]) {
      const bad = run(path);
      expect(bad.status).not.toBe(0);
      expect(bad.stdout).toBe("");
      expect(bad.stderr).not.toContain(path);
    }
  } finally {
    rmSync(dir, { force: true, recursive: true });
  }
});
