import { AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";

/**
 * Hang a plant's stem on a hinge at its base that bends it in the wind.
 *
 * The hinge's `+X` runs up the stem and its `+Y`, the axis `fromModel` turns
 * it about, lies level across the stem, square to `Z`: positive travel leans
 * the stem toward `+Z`, as a wind along `+Z` bends it, and the stem bends a
 * quarter turn either way, to the ground on either side. A stem with no
 * horizontal run square to `Z`, one leaning wholly along `X`, is refused.
 *
 * @param builder The plant's builder.
 * @param id The hinge's affordance id.
 * @param base The stem's base, model metres.
 * @param tip The stem's tip, model metres.
 * @param parts The parts the stem carries.
 * @throws {RangeError} For a stem with no length, or one along `X`.
 */
export function addStemHinge<Id extends string, Dimension extends string>(
  builder: AutoMovieArchetypeBuilder<Id, Dimension>,
  id: Id,
  base: IAutoMovieVector3,
  tip: IAutoMovieVector3,
  parts: readonly string[],
): void {
  const run: IAutoMovieVector3 = AutoMovieEngineVector3.create(
    tip.x - base.x,
    tip.y - base.y,
    tip.z - base.z,
  );
  const length: number = Math.hypot(run.x, run.y, run.z);
  if (!(length > 0)) throw new RangeError(`Stem ${id} has no length`);
  const along: IAutoMovieVector3 = AutoMovieEngineVector3.create(
    run.x / length,
    run.y / length,
    run.z / length,
  );
  // The level axis square to Z, with the part of it along the stem removed.
  const cross: IAutoMovieVector3 = AutoMovieEngineVector3.create(
    1 - along.x * along.x,
    -along.x * along.y,
    -along.x * along.z,
  );
  const size: number = Math.hypot(cross.x, cross.y, cross.z);
  if (!(size > 1e-9)) throw new RangeError(`Stem ${id} lies along X`);
  builder.affordance({
    id,
    kind: "hinge",
    frame: AutoMovieArchetypeFrame.facing(
      base,
      AutoMovieEngineVector3.create(cross.x / size, cross.y / size, cross.z / size),
      along,
    ),
    extent: null,
    travel: BEND,
    reverse: BEND,
    parts: [...parts],
  });
}

/** Degrees a stem bends either way: to the ground. */
const BEND: number = 90;
