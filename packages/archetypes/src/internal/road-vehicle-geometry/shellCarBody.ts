import { AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeCar } from "../../vehicles/AutoMovieArchetypeCar";
import { CAR_BODY_BUMPER } from "./CAR_BODY_BUMPER";
import { CAR_BODY_LEADING } from "./CAR_BODY_LEADING";
import { CAR_BODY_PAINT } from "./CAR_BODY_PAINT";
import { CAR_RECIPE_BELT } from "./CAR_RECIPE_BELT";
import { CAR_RECIPE_HANDLE } from "./CAR_RECIPE_HANDLE";
import { CAR_RECIPE_ROCKER } from "./CAR_RECIPE_ROCKER";
import type { ICarBodyLayout } from "./ICarBodyLayout";

/**
 * The shell: the floor, the front bumper, the bonnet rising from its leading
 * edge to the windscreen's foot with its lid on a hinge and a grip at the
 * lid's leading edge, and the roof on its pillars; `CarRear` builds what the
 * class carries behind the cabin.
 *
 * @param builder The car under construction.
 * @param l The layout.
 */
export function shellCarBody(
  builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeCar.Affordance,
    AutoMovieArchetypeCar.Dimension
  >,
  l: ICarBodyLayout,
): void {
  const width: number = l.d.width!;
  builder.box(
    "floor",
    AutoMovieEngineVector3.create(width, 0.12, l.front - l.rear),
    AutoMovieEngineVector3.create(0, l.floor - 0.06, (l.front + l.rear) / 2),
    { color: CAR_BODY_PAINT },
  );
  // The front in profile: the bumper's face up to `BUMPER`, the bonnet's
  // leading edge as far below the belt as a sedan's `LEADING` sits below
  // its belt, and the bonnet rising from it to the belt at the
  // windscreen's foot.
  const lead: number =
    l.belt - (CAR_RECIPE_ROCKER + CAR_RECIPE_BELT - CAR_BODY_LEADING);
  const x: number = width / 2;
  builder.box(
    "bumper",
    AutoMovieEngineVector3.create(width, CAR_BODY_BUMPER - l.floor, 0.12),
    AutoMovieEngineVector3.create(
      0,
      (CAR_BODY_BUMPER + l.floor) / 2,
      l.front - 0.06,
    ),
    { color: CAR_BODY_PAINT },
  );
  builder.convex(
    "bonnet",
    [
      AutoMovieEngineVector3.create(-x, l.floor, l.front - 0.12),
      AutoMovieEngineVector3.create(x, l.floor, l.front - 0.12),
      AutoMovieEngineVector3.create(-x, lead, l.front),
      AutoMovieEngineVector3.create(x, lead, l.front),
      AutoMovieEngineVector3.create(-x, l.floor, l.firewall),
      AutoMovieEngineVector3.create(x, l.floor, l.firewall),
      AutoMovieEngineVector3.create(-x, l.belt, l.firewall),
      AutoMovieEngineVector3.create(x, l.belt, l.firewall),
    ],
    undefined,
    { color: CAR_BODY_PAINT },
  );
  // The lid's vertices about its own centre, so its frame is its middle
  // and the hinge turns it about its rear edge.
  const lid: number = 0.03;
  const middle: IAutoMovieVector3 = AutoMovieEngineVector3.create(
    0,
    (lead + l.belt + lid) / 2,
    (l.front + l.firewall) / 2,
  );
  builder.convex(
    "bonnet-lid",
    [
      AutoMovieEngineVector3.create(-x + 0.02, lead, l.front),
      AutoMovieEngineVector3.create(x - 0.02, lead, l.front),
      AutoMovieEngineVector3.create(-x + 0.02, lead + lid, l.front),
      AutoMovieEngineVector3.create(x - 0.02, lead + lid, l.front),
      AutoMovieEngineVector3.create(-x + 0.02, l.belt, l.firewall),
      AutoMovieEngineVector3.create(x - 0.02, l.belt, l.firewall),
      AutoMovieEngineVector3.create(-x + 0.02, l.belt + lid, l.firewall),
      AutoMovieEngineVector3.create(x - 0.02, l.belt + lid, l.firewall),
    ].map(
      (point: IAutoMovieVector3): IAutoMovieVector3 =>
        AutoMovieEngineVector3.subtract(point, middle),
    ),
    middle,
    { color: CAR_BODY_PAINT },
  );
  builder.affordance({
    id: "bonnet",
    kind: "hinge",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, l.belt + 0.03, l.firewall),
      AutoMovieEngineVector3.create(-1, 0, 0),
      AutoMovieEngineVector3.create(0, 0, 1),
    ),
    extent: null,
    travel: l.d.bonnetSwing!,
    parts: ["bonnet-lid"],
  });
  // The opener stands ahead of the car and hooks the lid's leading edge at its middle; the grip rides the hinge.
  builder.affordance({
    id: "bonnetGrip",
    kind: "handle",
    symmetry: "none",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, lead + lid / 2, l.front),
      AutoMovieEngineVector3.create(0, 0, 1),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
    grip: "hook",
    aperture: lid,
    length: CAR_RECIPE_HANDLE.length,
    rides: "bonnet",
  });
  builder.box(
    "roof",
    AutoMovieEngineVector3.create(width, 0.04, l.firewall - 0.35 - l.back),
    AutoMovieEngineVector3.create(
      0,
      l.top - 0.02,
      (l.firewall - 0.35 + l.back) / 2,
    ),
    { color: CAR_BODY_PAINT },
  );
  for (const [name, x, z0, z1] of [
    ["pillar-front-left", l.half - 0.03, l.firewall, l.firewall - 0.35],
    ["pillar-front-right", -l.half + 0.03, l.firewall, l.firewall - 0.35],
    ["pillar-rear-left", l.half - 0.03, l.back, l.back],
    ["pillar-rear-right", -l.half + 0.03, l.back, l.back],
  ] as const)
    builder.rod(
      name,
      0.03,
      AutoMovieEngineVector3.create(x, l.belt, z0),
      AutoMovieEngineVector3.create(x, l.top - 0.04, z1),
      {
        color: CAR_BODY_PAINT,
      },
    );
}
