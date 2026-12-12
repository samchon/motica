import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeUnits } from "../../core/AutoMovieArchetypeUnits";
import type { AutoMovieArchetypeTransitBus } from "../../vehicles/AutoMovieArchetypeTransitBus";
import { TRANSIT_BUS_AISLE_BAND } from "./TRANSIT_BUS_AISLE_BAND";
import { TRANSIT_BUS_ARCH_HALF } from "./TRANSIT_BUS_ARCH_HALF";
import { TRANSIT_BUS_AXLES } from "./TRANSIT_BUS_AXLES";
import { TRANSIT_BUS_BODY } from "./TRANSIT_BUS_BODY";
import { TRANSIT_BUS_BUMPER } from "./TRANSIT_BUS_BUMPER";
import { TRANSIT_BUS_CEILING } from "./TRANSIT_BUS_CEILING";
import { TRANSIT_BUS_DARK } from "./TRANSIT_BUS_DARK";
import { TRANSIT_BUS_DECK_DEPTH } from "./TRANSIT_BUS_DECK_DEPTH";
import { TRANSIT_BUS_DOOR_HEIGHT } from "./TRANSIT_BUS_DOOR_HEIGHT";
import { TRANSIT_BUS_END } from "./TRANSIT_BUS_END";
import { TRANSIT_BUS_ENTRY } from "./TRANSIT_BUS_ENTRY";
import { TRANSIT_BUS_EXIT } from "./TRANSIT_BUS_EXIT";
import { TRANSIT_BUS_FLOOR } from "./TRANSIT_BUS_FLOOR";
import { TRANSIT_BUS_GLASS } from "./TRANSIT_BUS_GLASS";
import { TRANSIT_BUS_HALF_WIDTH } from "./TRANSIT_BUS_HALF_WIDTH";
import { TRANSIT_BUS_HEADLAMP } from "./TRANSIT_BUS_HEADLAMP";
import { TRANSIT_BUS_LEAF } from "./TRANSIT_BUS_LEAF";
import { TRANSIT_BUS_RADIUS } from "./TRANSIT_BUS_RADIUS";
import { TRANSIT_BUS_ROOF } from "./TRANSIT_BUS_ROOF";
import { TRANSIT_BUS_TAILLAMP } from "./TRANSIT_BUS_TAILLAMP";
import { TRANSIT_BUS_TYRE_WIDTH } from "./TRANSIT_BUS_TYRE_WIDTH";
import { TRANSIT_BUS_WALL } from "./TRANSIT_BUS_WALL";
import { TRANSIT_BUS_WELL_WIDTH } from "./TRANSIT_BUS_WELL_WIDTH";
import type { TransitBusBuilder } from "./TransitBusBuilder";
import { addTransitBusDeck } from "./addTransitBusDeck";
import { addTransitBusDoor } from "./addTransitBusDoor";
import { addTransitBusSeating } from "./addTransitBusSeating";
import { addTransitBusWall } from "./addTransitBusWall";
import { addTransitBusWheelHousing } from "./addTransitBusWheelHousing";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * Builds a rigid, two-door low-floor city bus for boarding, standing and seated
 * passenger scenes.
 */
export function createTransitBusArchetype(
  params: AutoMovieArchetypeTransitBus.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeTransitBus.Affordance,
  AutoMovieArchetypeTransitBus.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeTransitBus.Dimension> =
    new AutoMovieArchetypeDrawSession("transitBus", { aisleWidth: "m" }, seed, {
      aisleWidth: seed === undefined ? 0.59 : undefined,
    }, errors);
  const {
    aisleWidth,
  }: Record<AutoMovieArchetypeTransitBus.Dimension, number> = draw.dimensions({
    aisleWidth: TRANSIT_BUS_AISLE_BAND,
  });
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: TransitBusBuilder = new AutoMovieArchetypeBuilder({
    id: params.id ?? "transitBus",
    name: "low-floor transit bus",
    material: "steel",
    draw,
  });

  builder.box(
    "deck",
    AutoMovieEngineVector3.create(
      2 * (TRANSIT_BUS_HALF_WIDTH - TRANSIT_BUS_WELL_WIDTH),
      TRANSIT_BUS_DECK_DEPTH,
      2 * TRANSIT_BUS_END,
    ),
    AutoMovieEngineVector3.create(
      0,
      TRANSIT_BUS_FLOOR - TRANSIT_BUS_DECK_DEPTH / 2,
      0,
    ),
    TRANSIT_BUS_DARK,
  );
  // The center deck stays continuous while the outer strips clear each tyre.
  addTransitBusDeck(
    builder,
    -TRANSIT_BUS_END,
    TRANSIT_BUS_AXLES.rear - TRANSIT_BUS_ARCH_HALF,
    "aft",
  );
  addTransitBusDeck(
    builder,
    TRANSIT_BUS_AXLES.rear + TRANSIT_BUS_ARCH_HALF,
    TRANSIT_BUS_AXLES.front - TRANSIT_BUS_ARCH_HALF,
    "mid",
  );
  addTransitBusDeck(
    builder,
    TRANSIT_BUS_AXLES.front + TRANSIT_BUS_ARCH_HALF,
    TRANSIT_BUS_END,
    "fore",
  );
  builder.box(
    "roof",
    AutoMovieEngineVector3.create(
      2 * TRANSIT_BUS_HALF_WIDTH,
      0.27,
      2 * TRANSIT_BUS_END,
    ),
    AutoMovieEngineVector3.create(0, TRANSIT_BUS_CEILING + 0.135, 0),
    TRANSIT_BUS_BODY,
  );
  builder.box(
    "air-conditioning",
    AutoMovieEngineVector3.create(
      1.65,
      TRANSIT_BUS_ROOF - TRANSIT_BUS_CEILING - 0.27,
      2.6,
    ),
    AutoMovieEngineVector3.create(
      0,
      (TRANSIT_BUS_ROOF + TRANSIT_BUS_CEILING + 0.27) / 2,
      -1.65,
    ),
    TRANSIT_BUS_BODY,
  );
  for (const end of [-1, 1] as const) {
    const z: number = end * (TRANSIT_BUS_END - 0.035);
    builder.box(
      "end-lower-" + end,
      AutoMovieEngineVector3.create(2 * TRANSIT_BUS_HALF_WIDTH, 1.02, 0.07),
      AutoMovieEngineVector3.create(0, TRANSIT_BUS_FLOOR + 0.51, z),
      TRANSIT_BUS_BODY,
    );
    builder.box(
      "end-window-" + end,
      AutoMovieEngineVector3.create(
        2 * TRANSIT_BUS_HALF_WIDTH,
        TRANSIT_BUS_CEILING - TRANSIT_BUS_FLOOR - 1.02,
        0.07,
      ),
      AutoMovieEngineVector3.create(
        0,
        (TRANSIT_BUS_CEILING + TRANSIT_BUS_FLOOR + 1.02) / 2,
        z,
      ),
      TRANSIT_BUS_GLASS,
    );
    builder.box(
      "bumper-" + end,
      AutoMovieEngineVector3.create(
        2 * TRANSIT_BUS_HALF_WIDTH,
        0.25,
        TRANSIT_BUS_BUMPER,
      ),
      AutoMovieEngineVector3.create(
        0,
        TRANSIT_BUS_FLOOR + 0.1,
        end * (TRANSIT_BUS_END + TRANSIT_BUS_BUMPER / 2),
      ),
      TRANSIT_BUS_DARK,
    );
    for (const side of [-1, 1] as const)
      builder.box(
        "lamp-" + end + "-" + side,
        AutoMovieEngineVector3.create(0.32, 0.15, 0.035),
        AutoMovieEngineVector3.create(
          side * (TRANSIT_BUS_HALF_WIDTH - 0.33),
          TRANSIT_BUS_FLOOR + 0.37,
          end * TRANSIT_BUS_END,
        ),
        end === 1 ? TRANSIT_BUS_HEADLAMP : TRANSIT_BUS_TAILLAMP,
      );
  }

  // Mullions, wheel openings and door pockets are fixed to the shell.
  addTransitBusWall(builder, 1, -TRANSIT_BUS_END, TRANSIT_BUS_END, "street");
  addTransitBusWall(
    builder,
    -1,
    -TRANSIT_BUS_END,
    TRANSIT_BUS_EXIT.z - TRANSIT_BUS_LEAF,
    "curb-rear",
  );
  addTransitBusWall(
    builder,
    -1,
    TRANSIT_BUS_EXIT.z + TRANSIT_BUS_LEAF,
    TRANSIT_BUS_ENTRY.z - TRANSIT_BUS_LEAF,
    "curb-middle",
  );
  addTransitBusWall(
    builder,
    -1,
    TRANSIT_BUS_ENTRY.z + TRANSIT_BUS_LEAF,
    TRANSIT_BUS_END,
    "curb-front",
  );
  builder.box(
    "curb-header",
    AutoMovieEngineVector3.create(
      TRANSIT_BUS_WALL,
      TRANSIT_BUS_CEILING - TRANSIT_BUS_FLOOR - TRANSIT_BUS_DOOR_HEIGHT,
      2 * TRANSIT_BUS_END,
    ),
    AutoMovieEngineVector3.create(
      -TRANSIT_BUS_HALF_WIDTH + TRANSIT_BUS_WALL / 2,
      (TRANSIT_BUS_CEILING + TRANSIT_BUS_FLOOR + TRANSIT_BUS_DOOR_HEIGHT) / 2,
      0,
    ),
    TRANSIT_BUS_BODY,
  );
  for (const axle of ["front", "rear"] as const)
    for (const side of [-1, 1] as const) {
      const z: number = TRANSIT_BUS_AXLES[axle];
      builder.rod(
        "tyre-" + axle + "-" + side,
        TRANSIT_BUS_RADIUS,
        AutoMovieEngineVector3.create(
          side * (TRANSIT_BUS_HALF_WIDTH - TRANSIT_BUS_TYRE_WIDTH - 0.03),
          TRANSIT_BUS_RADIUS,
          z,
        ),
        AutoMovieEngineVector3.create(
          side * (TRANSIT_BUS_HALF_WIDTH - 0.03),
          TRANSIT_BUS_RADIUS,
          z,
        ),
        TRANSIT_BUS_DARK,
      );
      builder.rod(
        "hub-" + axle + "-" + side,
        0.21,
        AutoMovieEngineVector3.create(
          side * (TRANSIT_BUS_HALF_WIDTH - 0.04),
          TRANSIT_BUS_RADIUS,
          z,
        ),
        AutoMovieEngineVector3.create(
          side * (TRANSIT_BUS_HALF_WIDTH - 0.012),
          TRANSIT_BUS_RADIUS,
          z,
        ),
        TRANSIT_BUS_BODY,
      );
      addTransitBusWheelHousing(
        builder,
        side,
        z,
        "wheel-housing-" + axle + "-" + side,
      );
    }

  addTransitBusDoor(builder, TRANSIT_BUS_ENTRY);
  addTransitBusDoor(builder, TRANSIT_BUS_EXIT);

  addTransitBusSeating(
    builder,
    TRANSIT_BUS_FLOOR,
    aisleWidth,
    TRANSIT_BUS_DARK,
  );
  builder.affordance({
    id: "aisle",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, TRANSIT_BUS_FLOOR, 0),
    ),
    extent: null,
    width: aisleWidth,
    depth: 2 * (TRANSIT_BUS_END - 0.07),
  });
  return { success: true, value: builder.build(27_750 * AutoMovieArchetypeUnits.POUND) };
}
