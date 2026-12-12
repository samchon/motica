import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeCar } from "../../vehicles/AutoMovieArchetypeCar";
import { CAR_BODY_PAINT } from "./CAR_BODY_PAINT";
import { CAR_RECIPE_HANDLE } from "./CAR_RECIPE_HANDLE";
import type { ICarBodyLayout } from "./ICarBodyLayout";

/**
 * A sedan's or a hatchback's boot: its floor, walls and lid on a hinge with a
 * grip at its free edge, and the `load` surface on its floor.
 */
export function bootCarRear(
  builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeCar.Affordance,
    AutoMovieArchetypeCar.Dimension
  >,
  l: ICarBodyLayout,
): void {
  const width: number = l.d.width!;
  const length: number = l.back - l.rear;
  const middle: number = (l.back + l.rear) / 2;
  const rim: number = l.kind === "sedan" ? l.belt : l.top - 0.04;
  builder.box(
    "boot",
    AutoMovieEngineVector3.create(width, 0.1, length),
    AutoMovieEngineVector3.create(0, l.floor + 0.05, middle),
    {
      color: CAR_BODY_PAINT,
    },
  );
  for (const [name, x] of [
    ["boot-left", l.half - 0.02],
    ["boot-right", -l.half + 0.02],
  ] as const)
    builder.box(
      name,
      AutoMovieEngineVector3.create(0.04, rim - l.floor - 0.1, length),
      AutoMovieEngineVector3.create(x, (rim + l.floor + 0.1) / 2, middle),
      { color: CAR_BODY_PAINT },
    );

  // A sedan's lid lies on the boot and lifts at its rear edge; a hatchback's tailgate stands at the back and swings up from the roof.
  if (l.kind === "sedan") {
    builder.box(
      "boot-back",
      AutoMovieEngineVector3.create(width, l.belt - l.floor - 0.1, 0.04),
      AutoMovieEngineVector3.create(
        0,
        (l.belt + l.floor + 0.1) / 2,
        l.rear + 0.02,
      ),
      { color: CAR_BODY_PAINT },
    );
    builder.box(
      "boot-lid",
      AutoMovieEngineVector3.create(width - 0.04, SEDAN_LID, length),
      AutoMovieEngineVector3.create(0, l.belt + SEDAN_LID / 2, middle),
      { color: CAR_BODY_PAINT },
    );
  } else {
    builder.box(
      "boot-roof",
      AutoMovieEngineVector3.create(width, 0.04, length),
      AutoMovieEngineVector3.create(0, l.top - 0.02, middle),
      {
        color: CAR_BODY_PAINT,
      },
    );
    builder.box(
      "boot-lid",
      AutoMovieEngineVector3.create(
        width - 0.04,
        l.top - 0.04 - (l.floor + 0.1),
        HATCH_LID,
      ),
      AutoMovieEngineVector3.create(
        0,
        (l.top - 0.04 + l.floor + 0.1) / 2,
        l.rear + HATCH_LID / 2,
      ),
      { color: CAR_BODY_PAINT },
    );
  }
  builder.affordance({
    id: "boot",
    kind: "hinge",
    frame: AutoMovieArchetypeFrame.facing(
      l.kind === "sedan"
        ? AutoMovieEngineVector3.create(0, l.belt + SEDAN_LID, l.back)
        : AutoMovieEngineVector3.create(0, l.top - 0.04, l.rear + HATCH_LID / 2),
      AutoMovieEngineVector3.create(1, 0, 0),
      l.kind === "sedan"
        ? AutoMovieEngineVector3.create(0, 0, -1)
        : AutoMovieEngineVector3.create(0, -1, 0),
    ),
    extent: null,
    travel: l.d.bootSwing!,
    parts: ["boot-lid"],
  });
  // The opener stands behind the car and hooks the lid's free edge at its middle on the side facing them: a sedan lid's rear edge, a hatchback tailgate's bottom edge on its outer face, since that edge rests on the boot's floor. The grip rides the hinge.
  builder.affordance({
    id: "bootGrip",
    kind: "handle",
    symmetry: "none",
    frame: AutoMovieArchetypeFrame.facing(
      l.kind === "sedan"
        ? AutoMovieEngineVector3.create(0, l.belt + SEDAN_LID / 2, l.rear)
        : AutoMovieEngineVector3.create(0, l.floor + 0.1, l.rear),
      AutoMovieEngineVector3.create(0, 0, -1),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
    grip: "hook",
    aperture: l.kind === "sedan" ? SEDAN_LID : HATCH_LID,
    length: CAR_RECIPE_HANDLE.length,
    rides: "boot",
  });
  builder.affordance({
    id: "load",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, l.floor + 0.1, middle),
    ),
    extent: null,
    width: width - 0.08,
    depth: length - 0.04,
  });
}

/** A sedan's boot lid's thickness, metres. */
const SEDAN_LID: number = 0.03;

/** A hatchback's tailgate's thickness, metres. */
const HATCH_LID: number = 0.04;
