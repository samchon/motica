import type {
  IAutoMovieCompiledShotSource,
  IAutoMovieGeometryActorReader,
  IAutoMovieGeometryError,
  IAutoMovieResult,
} from "@automovie/interface";

import { requireModel } from "./requireModel";
import { refuseGeometry } from "../geometry-result/refuseGeometry";

/**
 * Find the one compiled shot that stages an actor; an actor in several shots
 * needs the shot id so geometry never depends on file order.
 */
export function findCompiledActor(
  shots: ReadonlyMap<string, IAutoMovieCompiledShotSource>,
  actor: string,
  shotId?: string,
): IAutoMovieResult<IAutoMovieGeometryActorReader.ICompiledActor, IAutoMovieGeometryError, null> {
  const candidates: IAutoMovieCompiledShotSource[] =
    shotId === undefined
      ? [...shots.values()]
      : [shots.get(shotId)].flatMap(
          (
            value: IAutoMovieCompiledShotSource | undefined,
          ): IAutoMovieCompiledShotSource[] =>
            value === undefined ? [] : [value],
        );
  const matches: IAutoMovieGeometryActorReader.ICompiledActor[] = [];
  for (const compiled of candidates) {
    const node:
      | IAutoMovieGeometryActorReader.ICompiledActor["node"]
      | undefined = compiled.scene.nodes.find(
      (item: IAutoMovieGeometryActorReader.ICompiledActor["node"]): boolean =>
        item.id === actor,
    );
    if (node === undefined) continue;
    matches.push(requireModel(compiled, node));
  }
  if (matches.length > 1)
    return refuseGeometry("measurement",
      `Actor "${actor}" appears in multiple compiled shots (${matches
        .map(
          (match: IAutoMovieGeometryActorReader.ICompiledActor): string =>
            match.compiled.shot.id,
        )
        .join(
          ", ",
        )}). Supply the shot id so geometry never depends on file order.`,
      { path: "$input.shot", value: shotId },
    );
  if (matches.length === 1) return { success: true, value: matches[0]! };
  return refuseGeometry("measurement",
    `Actor "${actor}" does not exist${shotId === undefined ? "" : ` in shot "${shotId}"`} in current compiled scenes. Compile the owning shot or correct the selector.`,
    { path: "$input.actor", value: actor },
  );
}
