import { AutoMovieEngineText } from "@automovie/engine";
import { execFileSync } from "node:child_process";
import * as fs from "node:fs/promises";
import * as path from "node:path";

import { hashPresentFile } from "../file/hashPresentFile";
import { hashText } from "../file/hashText";
import { readProductionSdkIdentity } from "../production/imports/readProductionSdkIdentity";
import type { IDigestCaptureSourceProps } from "./IDigestCaptureSourceProps";

/**
 * The source digest of a drawn capture's resume identity: what the draw reads
 * that neither the plan nor the revision proves.
 *
 * The revision names the production's commit, and only `+changes` when the
 * tree differs from it, so the digest adds the bytes of every file that
 * differs: tracked files changed against the commit, staged or not, and
 * untracked files git does not ignore, each hashed as it is now, or null when
 * deleted. It also adds the module path, the props file's text and the
 * backend with its Chromium version, which no file in the tree states.
 *
 * Git ignores `node_modules`, and a linked SDK rebuilt in place changes no
 * lockfile. Include the resolved SDK fingerprint so a shared chunk or linked
 * source change invalidates the earlier stills.
 *
 * Outside a git checkout, or without git, nothing proves the source, so it
 * returns null.
 */
export async function digestCaptureSource(
  props: IDigestCaptureSourceProps,
): Promise<string | null> {
  const { root }: IDigestCaptureSourceProps = props;
  let changed: string[];
  try {
    changed = [
      ...new Set([
        ...git(root, [
          "diff",
          "--name-only",
          "--relative",
          "-z",
          "HEAD",
          "--",
          ".",
        ]),
        ...git(root, ["ls-files", "-z", "--others", "--exclude-standard"]),
      ]),
    ].sort(AutoMovieEngineText.compareCodeUnits);
  } catch {
    return null;
  }
  const files: [string, string | null][] = await Promise.all(
    changed.map(
      async (name: string): Promise<[string, string | null]> => [
        name,
        await hashPresentFile(path.join(root, name)),
      ],
    ),
  );
  return hashText(
    JSON.stringify([
      path
        .relative(root, path.resolve(root, props.module))
        .split(path.sep)
        .join("/"),
      props.props === null
        ? null
        : await fs.readFile(path.resolve(root, props.props), "utf8"),
      props.backend,
      files,
      await readProductionSdkIdentity(root, "process"),
    ]),
  );
}

/** The paths git prints, NUL-separated and relative to `root`. */
function git(root: string, args: string[]): string[] {
  return execFileSync("git", ["-C", root, ...args], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
    windowsHide: true,
  })
    .split("\0")
    .filter((name: string): boolean => name !== "");
}
