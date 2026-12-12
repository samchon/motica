import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieVector3,
  IAutoMovieArchetypeError,
} from "@automovie/interface";

import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeConvexCell } from "../../core/AutoMovieArchetypeConvexCell";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeStillRings } from "../../gym/AutoMovieArchetypeStillRings";
import { STILL_RINGS_BANDS } from "./STILL_RINGS_BANDS";
import { STILL_RINGS_UNITS } from "./STILL_RINGS_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/** A competition still-rings frame. */
export function createStillRingsArchetype(
  params: AutoMovieArchetypeStillRings.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeStillRings.Affordance,
  AutoMovieArchetypeStillRings.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeStillRings.Dimension> =
    new AutoMovieArchetypeDrawSession(
      "stillRings",
      STILL_RINGS_UNITS,
      seed,
      params,
      errors,
    );
  const values: Record<AutoMovieArchetypeStillRings.Dimension, number> =
    draw.dimensions(STILL_RINGS_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeStillRings.Affordance,
    AutoMovieArchetypeStillRings.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "steel",
    id: params.id,
    name: "still rings",
    draw,
  });
  const pivotHeight: number = values.innerHeight + values.suspension;
  const tube: number = values.diameter / 2;
  const radius: number = values.opening / 2 + tube;
  const ringHeight: number = values.innerHeight + values.opening / 2;
  const ringTop: number = ringHeight + radius + tube;
  const strapTop: number = ringTop + values.strapLength;
  const frameHalf: number = 1.57;
  builder.box(
    "beam",
    AutoMovieEngineVector3.create(2 * frameHalf + 0.1, 0.1, 0.12),
    AutoMovieEngineVector3.create(0, pivotHeight + 0.05, 0),
    { color: "#929ba2" },
  );
  for (const [side, x] of [
    ["left", frameHalf],
    ["right", -frameHalf],
  ] as const) {
    builder.box(
      `${side}-post`,
      AutoMovieEngineVector3.create(0.1, pivotHeight, 0.1),
      AutoMovieEngineVector3.create(x, pivotHeight / 2, 0),
      {
        color: "#929ba2",
      },
    );
    builder.box(
      `${side}-foot`,
      AutoMovieEngineVector3.create(0.18, 0.08, 2.8),
      AutoMovieEngineVector3.create(x, 0.04, 0),
      {
        color: "#626d75",
      },
    );
    for (const z of [-1, 1] as const)
      builder.rod(
        `${side}-brace-${z}`,
        0.021,
        AutoMovieEngineVector3.create(x, 0.08, z * 1.3),
        AutoMovieEngineVector3.create(x, 2.3, 0),
        {
          color: "#929ba2",
        },
      );
  }

  const sections: number = 12;
  const angle: number = Math.PI / sections;
  const diagonal: number = tube * Math.SQRT1_2;
  const profile: readonly (readonly [number, number])[] = [
    [-tube, 0],
    [-diagonal, -diagonal],
    [0, -tube],
    [diagonal, -diagonal],
    [tube, 0],
    [diagonal, diagonal],
    [0, tube],
    [-diagonal, diagonal],
  ];
  // The radii describe the flat face of a section. Extend its corners to the
  // two radial seams so neighbouring sections touch around the open bore.
  const cell: AutoMovieArchetypeConvexCell.ICell =
    AutoMovieArchetypeConvexCell.of(
      [-1, 1].flatMap((side: number): IAutoMovieVector3[] =>
        profile.map(
          ([offset, z]: readonly [number, number]): IAutoMovieVector3 => {
            const radial: number = radius + offset;
            return AutoMovieEngineVector3.create(
              radial,
              side * radial * Math.tan(angle),
              z,
            );
          },
        ),
      ),
    );
  for (const side of ["left", "right"] as const) {
    const x: number = (values.spacing / 2) * (side === "left" ? 1 : -1);
    const pivot = `${side}Pivot` as const;
    const cable: string = `${side}-cable`;
    const strap: string = `${side}-strap`;
    const centre: IAutoMovieVector3 = AutoMovieEngineVector3.create(
      x,
      ringHeight,
      0,
    );
    builder.rod(
      cable,
      0.006,
      AutoMovieEngineVector3.create(x, strapTop, 0),
      AutoMovieEngineVector3.create(x, pivotHeight, 0),
      {
        color: "#45474b",
      },
    );
    builder.box(
      strap,
      AutoMovieEngineVector3.create(
        values.strapWidth,
        values.strapLength,
        0.006,
      ),
      AutoMovieEngineVector3.create(x, ringTop + values.strapLength / 2, 0),
      { color: "#62646b" },
    );
    const parts: string[] = [cable, strap];
    for (let i: number = 0; i < sections; ++i) {
      const id: string = `${side}-ring-${i}`;
      builder.convex(id, cell, centre, {
        color: "#b58755",
        rotation: AutoMovieEngineQuaternion.prepareAxisAngle(
          AutoMovieEngineVector3.create(0, 0, 1),
)(
          (i * 360) / sections - 90,
        ),
      });
      parts.push(id);
    }
    builder.affordance({
      id: pivot,
      kind: "hinge",
      extent: null,
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(x, pivotHeight, 0),
        AutoMovieEngineVector3.create(1, 0, 0),
      ),
      travel: 80,
      reverse: 80,
      parts,
    });
    builder.affordance({
      id: `${side}Grip`,
      kind: "handle",
      extent: null,
      frame: AutoMovieArchetypeFrame.upright(
        AutoMovieEngineVector3.create(x, ringHeight - radius, 0),
      ),
      aperture: values.diameter,
      length: 2 * radius * Math.tan(angle),
      symmetry: "round",
      rides: pivot,
    });
  }
  return { success: true, value: builder.build(values.mass) };
}
