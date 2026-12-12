import assert from "node:assert/strict";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { test } from "vitest";

import { selectScaffoldProjectName } from "./selectScaffoldProjectName";

test("prefers the typed name, then the installed production's name, then the target's own name", () => {
  withRoot((root: string): void => {
    const film: string = path.join(root, "My Film");
    fs.mkdirSync(film);
    assert.equal(selectScaffoldProjectName({ directory: "My Film", cwd: root, name: "typed" }), "typed");
    assert.equal(selectScaffoldProjectName({ directory: "My Film", cwd: root }), "my-film");
    // The working directory itself has no name to derive, so the terminal is asked.
    assert.equal(selectScaffoldProjectName({ directory: ".", cwd: film }), undefined);

    // A reinstall keeps package.json, so its name is the production's.
    fs.writeFileSync(path.join(film, "package.json"), JSON.stringify({ name: "installed-film" }));
    assert.equal(selectScaffoldProjectName({ directory: ".", cwd: film }), "installed-film");
    assert.equal(selectScaffoldProjectName({ directory: "My Film", cwd: root }), "installed-film");
    assert.equal(selectScaffoldProjectName({ directory: ".", cwd: film, name: "typed" }), "typed");

    fs.writeFileSync(path.join(film, "package.json"), JSON.stringify({ private: true }));
    assert.equal(selectScaffoldProjectName({ directory: ".", cwd: film }), undefined);
  });
});

test("names the package.json it cannot read", () => {
  withRoot((root: string): void => {
    const file: string = path.join(root, "package.json");
    fs.writeFileSync(file, "{ name:");
    assert.throws(
      () => selectScaffoldProjectName({ directory: ".", cwd: root }),
      (error: unknown): boolean =>
        error instanceof Error &&
        error.message === `${file} is not JSON` &&
        error.cause instanceof SyntaxError,
    );
  });
});

function withRoot(task: (root: string) => void): void {
  const root: string = fs.mkdtempSync(path.join(os.tmpdir(), "automovie-name-"));
  try {
    task(root);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}
