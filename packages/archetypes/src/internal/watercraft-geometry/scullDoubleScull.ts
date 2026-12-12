import { AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeDoubleScull } from "../../vehicles/AutoMovieArchetypeDoubleScull";
import { UP } from "../world-axes/UP";
import { DOUBLE_SCULL_BLADE_LENGTH } from "./DOUBLE_SCULL_BLADE_LENGTH";
import { DOUBLE_SCULL_CARBON } from "./DOUBLE_SCULL_CARBON";
import { DOUBLE_SCULL_DECK } from "./DOUBLE_SCULL_DECK";
import { DOUBLE_SCULL_RIM } from "./DOUBLE_SCULL_RIM";
import { DOUBLE_SCULL_SEAT } from "./DOUBLE_SCULL_SEAT";
import { DOUBLE_SCULL_WORK } from "./DOUBLE_SCULL_WORK";
import type { DoubleScullBuilder } from "./DoubleScullBuilder";

/**
 * A scull's swivel, dip, shaft, blade and handle are attached to the same
 * oarlock pivot.
 */
export function scullDoubleScull(
  builder: DoubleScullBuilder,
  name: `${AutoMovieArchetypeDoubleScull.Station}${AutoMovieArchetypeDoubleScull.Side}`,
  z: number,
  sign: number,
  length: number,
): void {
  const inboard: number = 0.88;
  const bladeLength: number = DOUBLE_SCULL_BLADE_LENGTH;
  const gripLength: number = 0.115;
  const bladeEnd: number = length - inboard;
  // The swivel stands its side's height of work above the seat, the left one higher.
  const pivot: IAutoMovieVector3 = AutoMovieEngineVector3.create(
    sign * 0.795,
    DOUBLE_SCULL_SEAT.y + (sign < 0 ? DOUBLE_SCULL_WORK.high : DOUBLE_SCULL_WORK.low),
    z,
  );
  function at(distance: number): IAutoMovieVector3 {
    return AutoMovieEngineVector3.add(
      pivot,
      AutoMovieEngineVector3.create(sign * distance, 0, 0),
    );
  }
  const along: IAutoMovieVector3 = AutoMovieEngineVector3.create(sign, 0, 0);
  const up: IAutoMovieVector3 = UP;
  const turn: AutoMovieArchetypeDoubleScull.Affordance = `${name}Sweep`;
  const dip: AutoMovieArchetypeDoubleScull.Affordance = `${name}Dip`;
  const grip: string = `${name}-grip`;
  const shaft: string = `${name}-shaft`;
  const blade: string = `${name}-blade`;
  builder.rod(
    `${name}-rigger`,
    0.016,
    AutoMovieEngineVector3.create(sign * 0.17, DOUBLE_SCULL_RIM, z + 0.24),
    pivot,
    {
      color: DOUBLE_SCULL_CARBON,
    },
  );
  builder.rod(grip, 0.017, at(-inboard), at(-inboard + gripLength), {
    color: DOUBLE_SCULL_CARBON,
  });
  builder.rod(
    shaft,
    0.019,
    at(-inboard + gripLength),
    at(bladeEnd - bladeLength),
    {
      color: DOUBLE_SCULL_CARBON,
    },
  );
  builder.box(
    blade,
    AutoMovieEngineVector3.create(bladeLength, 0.22, 0.012),
    at(bladeEnd - bladeLength / 2),
    {
      color: DOUBLE_SCULL_DECK,
    },
  );
  builder.affordance({
    id: turn,
    kind: "wheel",
    frame: AutoMovieArchetypeFrame.facing(
      pivot,
      AutoMovieEngineVector3.create(0, -sign, 0),
      AutoMovieEngineVector3.create(0, 0, 1),
    ),
    extent: null,
    travel: 60,
  });
  builder.affordance({
    id: dip,
    kind: "hinge",
    frame: AutoMovieArchetypeFrame.facing(
      pivot,
      AutoMovieEngineVector3.create(0, 0, sign),
      along,
    ),
    extent: null,
    travel: 15,
    reverse: 20,
    parts: [grip, shaft, blade],
    rides: turn,
  });
  builder.affordance({
    id: `${name}Handle`,
    kind: "handle",
    symmetry: "round",
    frame: AutoMovieArchetypeFrame.facing(
      at(-inboard + gripLength / 2),
      up,
      AutoMovieEngineVector3.scale(along, -1),
    ),
    extent: null,
    grip: "power",
    aperture: 0.034,
    length: gripLength,
    rides: dip,
  });
  builder.affordance({
    id: `${name}BladeTip`,
    kind: "surface",
    frame: AutoMovieArchetypeFrame.facing(
      at(bladeEnd),
      along,
      AutoMovieEngineVector3.create(0, 0, 1),
    ),
    extent: null,
    width: 0.012,
    depth: 0.22,
    rides: dip,
  });
}
