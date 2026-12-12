import * as fs from "node:fs";
import * as path from "node:path";

/**
 * The module props an inspector session passes its subjects: the JSON file
 * `--props` names against the production, or null without one. It reads them
 * before anything is served, so an unreadable file stops the session.
 */
export function readInspectProps(root: string, file: string | null): unknown {
  if (file === null) return null;
  const resolved: string = path.resolve(root, file);
  try {
    return JSON.parse(fs.readFileSync(resolved, "utf8"));
  } catch (error) {
    throw new Error(`Inspect --props ${resolved} is not a readable JSON file`, {
      cause: error,
    });
  }
}
