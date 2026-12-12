import type {
  IAutoMovieGeometryError,
  IAutoMovieHumanBodyLane,
  IAutoMovieHumanBodySources,
  IAutoMovieHumanNamedSource,
  IAutoMovieHumanSourceDefinition,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanBodyPreparationTrunkSource } from "./humanBodyPreparationTrunkSource";

/** Read one production original; null means an unrecognized request, not a successful missing part. */
export function humanBodyPreparationOriginal(
  context: IAutoMovieHumanBodySources.IOriginal,
  name: string,
): IAutoMovieResult<IAutoMovieHumanSourceDefinition | null, IAutoMovieGeometryError, null> {
  if (
    name === "trunk" ||
    name.startsWith("breast.") ||
    name.startsWith("gluteal.")
  ) {
    const trunk = humanBodyPreparationTrunkSource(context);
    if (!trunk.success) return trunk;
    const value = trunk.value.sources.filter(
          (source: IAutoMovieHumanNamedSource): boolean =>
            source.name === name,
        )
        .at(-1)?.result ?? null;
    return { success: true, value };
  }
  const sources: ReturnType<
    IAutoMovieHumanBodySources.IOriginal["limbSources"]
  > = context.limbSources();
  for (const side of ["left", "right"] as const) {
    if (name === "arm." + side || name === "thumb." + side || name.startsWith("finger." + side + ".")) {
      const arm = sources.arm(side);
      if (!arm.success) return arm;
      const value = name === "arm." + side
        ? arm.value.definition()
        : arm.value.digit(name)?.definition ?? null;
      return { success: true, value };
    }
    if (name === "leg." + side) return { success: true, value: sources.leg(side).leg.current() };
    if (name === "foot." + side) return { success: true, value: sources.leg(side).definition() };
    if (name.startsWith("toe." + side + "."))
      return { success: true, value: sources
          .leg(side)
          .toes()
          .find(
            (toe: IAutoMovieHumanBodyLane.IToe): boolean =>
              toe.toe.name === name,
          )?.definition ?? null };
  }
  return { success: true, value: null };
}
