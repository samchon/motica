import { AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeCar } from "../../vehicles/AutoMovieArchetypeCar";
import { CAR_BODY_PAINT } from "./CAR_BODY_PAINT";
import { CAR_BRIGHT_METAL } from "./CAR_BRIGHT_METAL";
import { CAR_DOOR_PAINT } from "./CAR_DOOR_PAINT";
import { CAR_RECIPE_CARGO_DOORS } from "./CAR_RECIPE_CARGO_DOORS";
import { CAR_RECIPE_HANDLE } from "./CAR_RECIPE_HANDLE";
import type { ICarBodyLayout } from "./ICarBodyLayout";
import { bulkheadCarBody } from "./bulkheadCarBody";

/**
 * A van's body behind its front doors: a bulkhead behind the seats, the cargo
 * floor, the side walls with the sliding door's opening on the kerb side, and
 * the two rear doors on their hinges, each with its handle.
 */
export function vanCarRear(
  builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeCar.Affordance,
    AutoMovieArchetypeCar.Dimension
  >,
  l: ICarBodyLayout,
): void {
  const width: number = l.d.width!;
  const bulkhead: number = bulkheadCarBody(l);
  const opening: number = l.d.sideDoorWidth!;
  const cargo: number = l.d.cargoFloor!;
  builder.box(
    "bulkhead",
    AutoMovieEngineVector3.create(width, l.top - l.floor, 0.04),
    AutoMovieEngineVector3.create(0, (l.top + l.floor) / 2, bulkhead + 0.02),
    {
      color: CAR_BODY_PAINT,
    },
  );
  builder.box(
    "cargo-floor",
    AutoMovieEngineVector3.create(width, cargo - l.floor, bulkhead - l.rear),
    AutoMovieEngineVector3.create(
      0,
      (cargo + l.floor) / 2,
      (bulkhead + l.rear) / 2,
    ),
    { color: CAR_BODY_PAINT },
  );
  // Two rear doors meet at the middle, each hinged at its outer edge on the body's rear face, so a positive travel swings it out behind the van; each has its handle near the middle.
  for (const [side, sign] of [
    ["Left", 1],
    ["Right", -1],
  ] as const) {
    const leaf: string = `rear-door-${side.toLowerCase()}`;
    const grip: string = `rear-door-handle-${side.toLowerCase()}`;
    builder.box(
      leaf,
      AutoMovieEngineVector3.create(width / 2, l.top - cargo, DOOR),
      AutoMovieEngineVector3.create(
        (sign * width) / 4,
        (l.top + cargo) / 2,
        l.rear + DOOR / 2,
      ),
      { color: CAR_DOOR_PAINT },
    );
    const handle: IAutoMovieVector3 = AutoMovieEngineVector3.create(
      sign * CAR_RECIPE_HANDLE.aft,
      l.belt - CAR_RECIPE_HANDLE.drop,
      l.rear - 0.03,
    );
    builder.rod(
      grip,
      0.01,
      AutoMovieEngineVector3.create(
        handle.x - CAR_RECIPE_HANDLE.length / 2,
        handle.y,
        handle.z,
      ),
      AutoMovieEngineVector3.create(
        handle.x + CAR_RECIPE_HANDLE.length / 2,
        handle.y,
        handle.z,
      ),
      { color: CAR_BRIGHT_METAL },
    );
    builder.affordance({
      id: `cargo${side}Door`,
      kind: "hinge",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(
          (sign * width) / 2,
          (l.top + cargo) / 2,
          l.rear,
        ),
        AutoMovieEngineVector3.create(0, -sign, 0),
        AutoMovieEngineVector3.create(-sign, 0, 0),
      ),
      extent: null,
      travel: CAR_RECIPE_CARGO_DOORS,
      parts: [leaf, grip],
    });
    builder.affordance({
      id: `cargo${side}DoorHandle`,
      kind: "handle",
      symmetry: "none",
      frame: AutoMovieArchetypeFrame.facing(
        handle,
        AutoMovieEngineVector3.create(0, 0, -1),
        AutoMovieEngineVector3.create(1, 0, 0),
      ),
      extent: null,
      grip: "hook",
      aperture: 0.02,
      length: CAR_RECIPE_HANDLE.length,
      rides: `cargo${side}Door`,
    });
  }

  // The kerb side's wall leaves the sliding door's opening behind the bulkhead, the middle pillar; the driver's side is closed from the middle pillar back. Both walls end at the rear doors' inner face.
  const kerb: number = -l.side;
  for (const [name, x, from, to] of [
    ["side-driver", l.side * (l.half - 0.02), l.pillar, l.rear + DOOR],
    ["side-kerb-rear", kerb * (l.half - 0.02), bulkhead - opening, l.rear + DOOR],
  ] as const)
    builder.box(
      name,
      AutoMovieEngineVector3.create(0.04, l.top - l.floor, from - to),
      AutoMovieEngineVector3.create(
        x,
        (l.top + l.floor) / 2,
        (from + to) / 2,
      ),
      { color: CAR_BODY_PAINT },
    );
  builder.affordance({
    id: "cargo",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, cargo, (bulkhead + l.rear) / 2),
    ),
    extent: null,
    width: width - 0.08,
    depth: bulkhead - l.rear - 0.04,
  });
}

/** The rear doors' thickness, metres. */
const DOOR: number = 0.04;
