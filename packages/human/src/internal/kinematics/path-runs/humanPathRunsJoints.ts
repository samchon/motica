import { AutoMovieEngineViewJointedPath } from "@automovie/engine";
import type { IAutoMovieViewJointedPath } from "@automovie/interface";

import type { AutoMovieHumanPathRuns } from "../../../generation/AutoMovieHumanPathRuns";
import { humanResultReason } from "../../result/humanResultReason";

/**
 * The exact run ends of a jointed path: 0, the middle of every interior centre's turn, and the path's arclength.
 *
 * @evidence contracts/development/implementation.md#principled-implementation The engine's own path preparation dates each turn in arclength; a turn is symmetric about its corner's bisector, so its middle `start + h` is the path's point for that centre, and the path ends one last straight run, less the last set-back, past the last turn.
 * @evidence contracts/development/implementation.md#clear-and-simple-structure One preparation and one pass over its turns.
 * @evidence contracts/development/implementation.md#prohibited-implementation-shortcuts An inadmissible path is refused with the engine's reason; no scan or polyline length stands in.
 * @evidence contracts/development/implementation.md#efficient-algorithms Linear in the centres.
 * @evidenceExclude contracts/development/implementation.md#reuse-equivalent-work A pure reading coordinates no shared work.
 * @evidence contracts/development/implementation.md#bound-retention-and-release-resources Returns one array.
 */
export function humanPathRunsJoints(centres: readonly AutoMovieHumanPathRuns.V3[], halves: readonly number[]): number[] {
  const pathResult = AutoMovieEngineViewJointedPath.prepare(
    centres.map((c: AutoMovieHumanPathRuns.V3): [number, number, number] => [
      c[0]!,
      c[1]!,
      c[2]!,
    ]),
    halves,
  );
  if (!pathResult.success) throw new Error("path runs: " + humanResultReason(pathResult));
  const path = pathResult.value;
  const turns: IAutoMovieViewJointedPath.ITurn[] = path.turns;
  const last: IAutoMovieViewJointedPath.ITurn | undefined = turns.at(-1);
  const end: number = last === undefined
    ? path.lengths[0]!
    : last.start + 2 * last.half + path.lengths.at(-1)! - last.setback;
  return [
    0,
    ...turns.map((turn: IAutoMovieViewJointedPath.ITurn): number => turn.start + turn.half),
    end,
  ];
}
