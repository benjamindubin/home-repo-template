import { chmodSync, existsSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/** Make a temporary folder that is removed when the test ends. */
export function tempDir(t) {
  const folder = mkdtempSync(join(tmpdir(), "home-repo-template-"));
  t.after(() => {
    if (existsSync(join(folder, "locked"))) chmodSync(join(folder, "locked"), 0o700);
    rmSync(folder, { recursive: true, force: true });
  });
  return folder;
}

/** Make a folder that nobody may open. tempDir opens it again before it removes its folder. */
export function lockedDir(parent) {
  const folder = join(parent, "locked");
  mkdirSync(folder);
  chmodSync(folder, 0);
  return folder;
}
