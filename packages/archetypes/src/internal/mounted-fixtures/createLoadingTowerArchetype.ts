import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetypeLoadingTower } from "../../architecture/AutoMovieArchetypeLoadingTower";
import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { LOADING_TOWER_BANDS } from "./LOADING_TOWER_BANDS";
import { LOADING_TOWER_UNITS } from "./LOADING_TOWER_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/** A fictional timber loading tower with fixed wheel faces and a stage gangway. */
export function createLoadingTowerArchetype(
  params: AutoMovieArchetypeLoadingTower.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeLoadingTower.Affordance,
  AutoMovieArchetypeLoadingTower.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeLoadingTower.Dimension> =
    new AutoMovieArchetypeDrawSession(
      "loading tower",
      LOADING_TOWER_UNITS,
      seed,
      params,
      errors,
    );
  const d: Record<AutoMovieArchetypeLoadingTower.Dimension, number> =
    draw.dimensions(LOADING_TOWER_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeLoadingTower.Affordance,
    AutoMovieArchetypeLoadingTower.Dimension
  > = new AutoMovieArchetypeBuilder({
    id: params.id,
    name: "loading tower",
    material: "composite",
    acoustic: "metal",
    draw,
  });
  const timber: string = "#71503a";
  const floor: string = "#906b4a";
  const trim: string = "#4b3930";
  const iron: string = "#353130";
  const thickness: number = 0.12;
  const boardingY: number = 0.35;
  const front: number = d.depth / 2;
  const openingWidth: number = d.width * 0.56;
  const openingHeight: number = 2.05;

  // Contact rectangles are the top faces of the corresponding slabs.
  function slab(
    id: Exclude<AutoMovieArchetypeLoadingTower.Affordance, "door">,
    width: number,
    depth: number,
    y: number,
    z: number,
  ): void {
    builder.box(
      id,
      AutoMovieEngineVector3.create(width, thickness, depth),
      AutoMovieEngineVector3.create(0, y - thickness / 2, z),
      { color: floor },
    );
    builder.affordance({
      id,
      kind: "surface",
      frame: AutoMovieArchetypeFrame.upright(
        AutoMovieEngineVector3.create(0, y, z),
      ),
      extent: null,
      width,
      depth,
    });
  }
  slab("boarding", openingWidth, 0.85, boardingY, -front - 0.85 / 2);
  slab("platform", d.width - 2 * thickness, d.depth, d.platformHeight, 0);
  slab(
    "gangway",
    openingWidth,
    d.gangwayDepth,
    d.platformHeight,
    front + d.gangwayDepth / 2,
  );

  builder.box(
    "lower-floor",
    AutoMovieEngineVector3.create(d.width - 2 * thickness, thickness, d.depth),
    AutoMovieEngineVector3.create(0, boardingY - thickness / 2, 0),
    { color: floor },
  );

  const sideX: number = (d.width - thickness) / 2;
  const rearJambWidth: number = (d.width - openingWidth) / 2;
  const jambX: number = (d.width + openingWidth) / 4;
  const lowerHeight: number = d.platformHeight - boardingY;
  const upperHeight: number = openingHeight + thickness;
  for (const side of [-1, 1]) {
    const suffix: string = side < 0 ? "left" : "right";
    builder.box(
      `lower-side-${suffix}`,
      AutoMovieEngineVector3.create(thickness, lowerHeight, d.depth),
      AutoMovieEngineVector3.create(
        side * sideX,
        boardingY + lowerHeight / 2,
        0,
      ),
      { color: timber },
    );
    builder.box(
      `rear-jamb-${suffix}`,
      AutoMovieEngineVector3.create(rearJambWidth, lowerHeight, thickness),
      AutoMovieEngineVector3.create(
        side * jambX,
        boardingY + lowerHeight / 2,
        -front + thickness / 2,
      ),
      { color: trim },
    );
    builder.box(
      `front-jamb-${suffix}`,
      AutoMovieEngineVector3.create(rearJambWidth, upperHeight, thickness),
      AutoMovieEngineVector3.create(
        side * jambX,
        d.platformHeight + upperHeight / 2,
        front - thickness / 2,
      ),
      { color: timber },
    );
    builder.box(
      `upper-side-${suffix}`,
      AutoMovieEngineVector3.create(thickness, openingHeight * 0.46, d.depth),
      AutoMovieEngineVector3.create(
        side * sideX,
        d.platformHeight + openingHeight * 0.23,
        0,
      ),
      { color: timber },
    );

    // Shallow scenic wheel faces sit on the outside of the side walls.
    for (const end of [-1, 1]) {
      const wheel: string = `wheel-${suffix}-${end < 0 ? "rear" : "front"}`;
      const y: number = 0.44;
      const z: number = (end * d.depth) / 4;
      const inner: number = (side * d.width) / 2;
      const outer: number = inner + side * 0.16;
      builder.rod(
        wheel,
        y,
        AutoMovieEngineVector3.create(inner, y, z),
        AutoMovieEngineVector3.create(outer, y, z),
        { color: trim },
      );
      builder.rod(
        `${wheel}-hub`,
        y * 0.24,
        AutoMovieEngineVector3.create(outer, y, z),
        AutoMovieEngineVector3.create(outer + side * 0.05, y, z),
        { color: iron },
      );
    }
  }
  builder.box(
    "front-panel",
    AutoMovieEngineVector3.create(d.width, lowerHeight, thickness),
    AutoMovieEngineVector3.create(
      0,
      boardingY + lowerHeight / 2,
      front - thickness / 2,
    ),
    { color: timber },
  );
  builder.box(
    "door-lintel",
    AutoMovieEngineVector3.create(openingWidth, thickness, thickness),
    AutoMovieEngineVector3.create(
      0,
      d.platformHeight + openingHeight + thickness / 2,
      front - thickness / 2,
    ),
    { color: trim },
  );
  builder.affordance({
    id: "door",
    kind: "aperture",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, d.platformHeight, front),
    ),
    extent: null,
    width: openingWidth,
    height: openingHeight,
  });
  return { success: true, value: builder.build(d.mass) };
}
