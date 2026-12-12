import type { IAutoMovieRetainedWorldRootComparison } from "@automovie/interface";
import * as fs from "node:fs/promises";
import * as path from "node:path";

import type { AutoMovieCliCaptureTypes } from "../../capture/AutoMovieCliCaptureTypes";
import { hashFile } from "../file/hashFile";
import { hashText } from "../file/hashText";
import { parseJsonFile } from "../file/parseJsonFile";
import type { IWorldRootSeal } from "./IWorldRootSeal";
import type { IWorldRootSealWritten } from "./IWorldRootSealWritten";

/**
 * Seal the inputs a drawn capture measures a world root from, so a retained
 * comparison can prove which source produced each root sample.
 *
 * The input files are hashed before the capture runs and again after it
 * writes its record. The record's `section.worldRoot` carries the role, the
 * entity and root path, the world frame and the digest of the input names and
 * their first hashes. The manifest written beside the record repeats that
 * source with the record's digest and both hashes of every input. A file
 * changed during the capture shows as different hashes, which the comparison
 * reports as stale.
 *
 * The world frame is the production's own: AutoMovie scenes are in metres
 * with +Y up, and one production package places all of its takes in one
 * world, so the frame digest names the package.
 */
export async function sealWorldRoot(
  root: string,
  files: readonly string[],
  query: AutoMovieCliCaptureTypes.IWorldRootQuery,
): Promise<IWorldRootSeal> {
  const names: string[] = files.map((file: string): string =>
    path.relative(root, path.resolve(root, file)).split(path.sep).join("/"),
  );
  const before: string[] = await Promise.all(
    names.map((name: string): Promise<string> =>
      hashFile(path.join(root, name)),
    ),
  );
  const manifestFile: string = path.join(root, "package.json");
  const manifest: IPackageManifest = parseJsonFile(
    await fs.readFile(manifestFile, "utf8"),
    manifestFile,
  ) as IPackageManifest;
  const source: IAutoMovieRetainedWorldRootComparison.ISource = {
    role: query.role,
    entity: query.path.split("/")[0]!,
    rootPath: query.path,
    worldFrameSha256: hashText(
      JSON.stringify(["automovie-world-metres-y-up", manifest.name ?? null]),
    ),
    manifestSha256: hashText(
      JSON.stringify(
        names.map((name: string, k: number): [string, string] => [
          name,
          before[k]!,
        ]),
      ),
    ),
  };
  return {
    section: { worldRoot: source },
    async finish(
      recordFile: string,
      recordText: string,
    ): Promise<IWorldRootSealWritten> {
      const inputs: IAutoMovieRetainedWorldRootComparison.IInputFile[] =
        await Promise.all(
          names.map(
            async (
              name: string,
              k: number,
            ): Promise<IAutoMovieRetainedWorldRootComparison.IInputFile> => ({
              file: name,
              beforeSha256: before[k]!,
              afterSha256: await hashFile(path.join(root, name)),
            }),
          ),
        );
      const sealed: IAutoMovieRetainedWorldRootComparison.IManifest = {
        version: 1,
        recordSha256: hashText(recordText),
        source,
        inputs,
      };
      const text: string = JSON.stringify(sealed, null, 2) + "\n";
      const file: string = path.join(
        path.dirname(recordFile),
        WORLD_ROOT_MANIFEST,
      );
      await fs.writeFile(file, text);
      return { file, sha256: hashText(text) };
    },
  };
}

/** The package field that names the production's world. */
interface IPackageManifest {
  name?: string;
}

/** The manifest's name beside its record. */
const WORLD_ROOT_MANIFEST: string = "world-root.json";
