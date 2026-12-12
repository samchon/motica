import * as path from "node:path";

/**
 * Resolve a scaffold skill placeholder to its repository skill path.
 *
 * Pass a scaffold-relative path with the host separator. A file named `$item`
 * under `.agents/skills` refers to `item` at the same location in the repository.
 * Return a slash-separated path relative to `.agents/skills`, or `null`.
 */
export function sharedSkillPath(relative: string): string | null {
  const parts: string[] = relative.split(path.sep);
  if (parts.length < 3 || parts[0] !== ".agents" || parts[1] !== "skills")
    return null;
  const match: RegExpExecArray | null = PLACEHOLDER.exec(parts.at(-1)!);
  if (match === null || match[1] === "." || match[1] === "..") return null;
  return [...parts.slice(2, -1), match[1]!].join("/");
}

/**
 * A placeholder's file name: `$` followed by one portable path segment.
 */
const PLACEHOLDER: RegExp = /^\$([a-zA-Z0-9_-][a-zA-Z0-9_.-]*)$/u;
