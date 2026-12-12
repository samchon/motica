import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieVector3,
  IAutoMovieArchetypeError,
} from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBand } from "../../core/AutoMovieArchetypeBand";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeLaceUpShoe } from "../../props/AutoMovieArchetypeLaceUpShoe";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/** Construct a finite shoe and the material around its lace openings. */
export function createLaceUpShoeArchetype(
  params: AutoMovieArchetypeLaceUpShoe.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<AutoMovieArchetypeLaceUpShoe.Affordance, AutoMovieArchetypeLaceUpShoe.Dimension> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw = new AutoMovieArchetypeDrawSession<AutoMovieArchetypeLaceUpShoe.Dimension>(
    "laceUpShoe",
    { width: "m", length: "m" },
    seed,
    params,
    errors,
  );
  const { length, width } = draw.dimensions({
    length: AutoMovieArchetypeBand.metres(0.27, 0.31, "Coarse stage shoe footprint", true),
    width: AutoMovieArchetypeBand.metres(0.104, 0.126, "Coarse stage shoe footprint", true),
  });
  if (errors.length > 0) return refusedArchetypeConstruction(errors);

  const builder = new AutoMovieArchetypeBuilder<AutoMovieArchetypeLaceUpShoe.Affordance, AutoMovieArchetypeLaceUpShoe.Dimension>({
    id: params.id,
    name: "lace-up practice shoe",
    material: "composite",
    acoustic: "soft",
    draw,
  });
  const xScale = width / 0.115;
  const zScale = length / 0.29;
  function position(x: number, y: number, z: number): IAutoMovieVector3 {
    return AutoMovieEngineVector3.create(x * xScale, y, z * zScale);
  }
  function shoeBox(
    id: string,
    size: IAutoMovieVector3,
    centre: IAutoMovieVector3,
    color: string,
  ): void {
    builder.box(
      id,
      position(size.x, size.y, size.z),
      position(centre.x, centre.y, centre.z),
      { color },
    );
  }
  const upper = "#304b65";
  const outsole = [
    { x: -0.042, z: -0.145 }, { x: 0.042, z: -0.145 }, { x: 0.052, z: -0.113 }, { x: 0.0575, z: 0.071 },
    { x: 0.038, z: 0.145 }, { x: -0.038, z: 0.145 }, { x: -0.0575, z: 0.071 }, { x: -0.052, z: -0.113 },
  ];
  builder.convex(
    "sole",
    outsole.flatMap(({ x, z }) => [position(x, 0, z), position(x, 0.014, z)]),
    undefined,
    { color: "#171d25", surface: "sole" },
  );
  builder.convex("toe-upper", [
    ...([-1, 1] as const).flatMap((sign) => [
      position(sign * 0.033, 0.014, 0.137),
      position(sign * 0.033, 0.031, 0.137),
      position(sign * 0.050, 0.014, 0.082),
      position(sign * 0.050, 0.046, 0.082),
      position(sign * 0.049, 0.014, 0.030),
      position(sign * 0.049, 0.059, 0.030),
    ]),
  ], undefined, { color: upper });
  shoeBox("heel-counter", { x: 0.085, y: 0.048, z: 0.012 }, { x: 0, y: 0.038, z: -0.126 }, upper);
  shoeBox("tongue", { x: 0.036, y: 0.007, z: 0.077 }, { x: 0, y: 0.0635, z: -0.0065 }, "#58738e");

  const y = 0.070;
  const aperture = 0.003;
  const metal = 0.001;
  const segments = 12;
  // The chord's closest point to the centre, less the wall radius, is the bore.
  const ringRadius = (aperture + metal) / Math.cos(Math.PI / segments);
  for (const { side, direction, site } of [
    { side: "left", direction: 1, site: "laceLeft" },
    { side: "right", direction: -1, site: "laceRight" },
  ] as const) {
    shoeBox(`${side}-quarter`, { x: 0.014, y: 0.046, z: 0.156 }, { x: direction * 0.045, y: 0.037, z: -0.045 }, upper);
    shoeBox(`${side}-lace-rail`, { x: 0.010, y: 0.012, z: 0.062 }, { x: direction * 0.045, y: 0.064, z: -0.0075 }, upper);
    for (const [row, z] of [-0.024, -0.0075, 0.009].entries()) {
      const centre = position(direction * 0.025, y, z);
      const prefix = `${side}-eyelet-${row + 1}`;
      const inner = Math.abs(centre.x) + ringRadius - metal / 2;
      const outer = 0.045 * xScale;
      builder.box(
        `${prefix}-tab`,
        AutoMovieEngineVector3.create(outer - inner, 0.003, 0.010),
        AutoMovieEngineVector3.create(direction * (inner + outer) / 2, y, centre.z),
        { color: upper },
      );
      function ringPoint(index: number): IAutoMovieVector3 {
        const angle = (2 * Math.PI * index) / segments;
        return AutoMovieEngineVector3.create(
          centre.x + ringRadius * Math.cos(angle),
          y,
          centre.z + ringRadius * Math.sin(angle),
        );
      }
      for (let segment = 0; segment < segments; ++segment)
        builder.rod(`${prefix}-${segment}`, metal, ringPoint(segment), ringPoint(segment + 1), {
          round: true,
          color: "#ced8df",
          surface: "steel",
        });
      if (row === 0)
        builder.affordance({
          id: site,
          kind: "circular-aperture",
          frame: AutoMovieArchetypeFrame.upright({ ...centre, y: y + metal }),
          extent: null,
          radius: aperture,
        });
    }
  }
  return { success: true, value: builder.build(0.24) };
}
