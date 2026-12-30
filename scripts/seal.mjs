// Run locally. Never print the private file's name, labels or contents.
import { createHash } from "node:crypto";
import { readFileSync, realpathSync, statSync } from "node:fs";
import { relative, sep, isAbsolute } from "node:path";
import { fileURLToPath } from "node:url";
try {
  const root = realpathSync(fileURLToPath(new URL("../", import.meta.url)));
  const file = realpathSync(process.argv[2]);
  const path = relative(root, file);
  if (!isAbsolute(path) && !path.startsWith(".." + sep)) throw Error();
  if (!statSync(file).isFile()) throw Error();
  const bytes = readFileSync(file);
  const data = JSON.parse(bytes.toString("utf8"));
  if (
    !Array.isArray(data) ||
    data.length !== 8 ||
    data.some((row) => !row || typeof row !== "object" || Array.isArray(row))
  )
    throw Error();
  console.log(createHash("sha256").update(bytes).digest("hex"));
} catch {
  console.error(
    "Supply one external JSON file containing an array of eight objects.",
  );
  process.exitCode = 1;
}
