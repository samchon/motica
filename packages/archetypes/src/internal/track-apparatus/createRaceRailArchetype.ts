import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieVector3,
  IAutoMovieArchetypeError,
} from "@automovie/interface";

import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeOval } from "../../core/AutoMovieArchetypeOval";
import { AutoMovieArchetypeRaceRail } from "../../sport/AutoMovieArchetypeRaceRail";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * A racecourse's inner rail round an oval (`AutoMovieArchetypeOval`): a top
 * rail on posts, laid along the rail line every post spacing, the infield on
 * the runners' left as they run counter-clockwise.
 */
export function createRaceRailArchetype(
  params: AutoMovieArchetypeRaceRail.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeRaceRail.Affordance,
  AutoMovieArchetypeRaceRail.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeRaceRail.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeRaceRail.Dimension>(
      "raceRail",
      AutoMovieArchetypeRaceRail.UNITS,
      seed,
      params,
      errors,
    );
  const d: Record<AutoMovieArchetypeRaceRail.Dimension, number> =
    draw.dimensions(AutoMovieArchetypeRaceRail.BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const oval: AutoMovieArchetypeOval.IOval = AutoMovieArchetypeOval.lapped(
    AutoMovieArchetypeRaceRail.LAP,
    d.radius,
  );
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeRaceRail.Affordance,
    AutoMovieArchetypeRaceRail.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "aluminium",
    id: params.id,
    name: "racecourse inner rail",
    draw,
  });
  const points: IAutoMovieVector3[] = AutoMovieArchetypeOval.rail(
    oval,
    d.spacing,
  );
  points.forEach((at: IAutoMovieVector3, k: number): void => {
    const next: IAutoMovieVector3 = points[(k + 1) % points.length]!;
    builder.rod(
      `post${k}`,
      d.post,
      AutoMovieEngineVector3.create(at.x, 0, at.z),
      AutoMovieEngineVector3.create(at.x, d.height, at.z),
      {
        color: "#f4f4f4",
      },
    );
    builder.rod(
      `rail${k}`,
      d.post,
      AutoMovieEngineVector3.create(at.x, d.height, at.z),
      AutoMovieEngineVector3.create(next.x, d.height, next.z),
      { color: "#f4f4f4" },
    );
  });
  builder.affordance({
    id: "start",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(points[0]!.x, 0, points[0]!.z),
      AutoMovieEngineVector3.create(0, 1, 0),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
  });
  return { success: true, value: builder.build(d.mass * points.length) };
}
