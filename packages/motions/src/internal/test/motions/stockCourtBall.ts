import { AutoMovieArchetypeSphericalBall } from "@automovie/archetypes";
import type { IAutoMovieMotionHumanProp } from "@automovie/interface";

import { requireArchetypeFixture } from "../requireArchetypeFixture";

/** The regulation basketball and grip used by the court fixtures. */
export function stockCourtBall(): IAutoMovieMotionHumanProp {
  const model = requireArchetypeFixture(AutoMovieArchetypeSphericalBall.create({
    id: "ball",
    kind: "basketball",
  }));
  return {
    subject: "ball",
    frame: {
      position: { x: -0.26, y: 0.96 - model.dimensions.diameter! / 2, z: 0.42 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
    },
    points: {},
    affordances: model.affordances,
    shapes: model.shapes(),
    body: model.body,
  };
}
