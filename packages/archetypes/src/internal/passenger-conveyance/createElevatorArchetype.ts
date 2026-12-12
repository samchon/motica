import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetypeElevator } from "../../architecture/AutoMovieArchetypeElevator";
import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { ELEVATOR_BANDS } from "./ELEVATOR_BANDS";
import { ELEVATOR_CARS } from "./ELEVATOR_CARS";
import { ELEVATOR_DOORS } from "./ELEVATOR_DOORS";
import { ELEVATOR_UNITS } from "./ELEVATOR_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * A passenger lift's car at a landing: the accessible car with a centred,
 * centre-opening door.
 */
export function createElevatorArchetype(
  params: AutoMovieArchetypeElevator.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeElevator.Affordance,
  AutoMovieArchetypeElevator.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeElevator.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeElevator.Dimension>(
      "elevator",
      ELEVATOR_UNITS,
      seed,
      params,
      errors,
    );
  type Picked = {
    name: AutoMovieArchetypeElevator.Height | undefined;
    figures: Readonly<
      Partial<Record<AutoMovieArchetypeElevator.Dimension, number>>
    >;
  };
  const car: Picked = draw.model<AutoMovieArchetypeElevator.Height>(
    "car",
    params.car,
    ELEVATOR_CARS,
  );
  const height: number = car.figures.height!;
  // A door is picked only among the heights below the car's, so it never reaches the roof.
  const door: Picked = draw.model<AutoMovieArchetypeElevator.Height>(
    "doorway",
    params.doorway,
    Object.fromEntries(
      Object.entries(ELEVATOR_DOORS).filter(
        ([, figures]: [
          string,
          (
            | Readonly<
                Partial<Record<AutoMovieArchetypeElevator.Dimension, number>>
              >
            | undefined
          ),
        ]): boolean => figures!.doorHeight! < height,
      ),
    ),
  );
  const doorHeight: number = door.figures.doorHeight!;
  const d: Record<
    Exclude<AutoMovieArchetypeElevator.Dimension, "height" | "doorHeight">,
    number
  > = draw.dimensions(ELEVATOR_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeElevator.Affordance,
    AutoMovieArchetypeElevator.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic: "metal",
    id: params.id,
    name: `lift car ${car.name} mm, door ${door.name} mm`,
    draw,
  });
  const width: number = d.width;
  const back: number = -d.depth;
  const returns: number = back + d.returnDepth;
  const clear: number = d.door;
  const half: number = clear / 2;
  const middle: number = back / 2;
  const grey: string = "#9aa1a8";
  builder.box(
    "floor",
    AutoMovieEngineVector3.create(
      width + 2 * ESTIMATES.wall,
      ESTIMATES.wall,
      d.depth,
    ),
    AutoMovieEngineVector3.create(0, -ESTIMATES.wall / 2, middle),
    { color: "#5d6166" },
  );
  builder.box(
    "roof",
    AutoMovieEngineVector3.create(
      width + 2 * ESTIMATES.wall,
      ESTIMATES.wall,
      d.depth,
    ),
    AutoMovieEngineVector3.create(0, height + ESTIMATES.wall / 2, middle),
    { color: grey },
  );
  builder.box(
    "back",
    AutoMovieEngineVector3.create(
      width + 2 * ESTIMATES.wall,
      height,
      ESTIMATES.wall,
    ),
    AutoMovieEngineVector3.create(0, height / 2, back - ESTIMATES.wall / 2),
    { color: grey },
  );
  for (const [id, sign] of [
    ["side-left", 1],
    ["side-right", -1],
  ] as const)
    builder.box(
      id,
      AutoMovieEngineVector3.create(ESTIMATES.wall, height, d.depth),
      AutoMovieEngineVector3.create(
        (sign * (width + ESTIMATES.wall)) / 2,
        height / 2,
        middle,
      ),
      { color: grey },
    );
  const strip: number = (width - clear) / 2;
  for (const [id, sign] of [
    ["return-left", 1],
    ["return-right", -1],
  ] as const)
    builder.box(
      id,
      AutoMovieEngineVector3.create(strip, height, ESTIMATES.wall),
      AutoMovieEngineVector3.create(
        sign * (half + strip / 2),
        height / 2,
        returns + ESTIMATES.wall / 2,
      ),
      { color: grey },
    );
  builder.box(
    "header",
    AutoMovieEngineVector3.create(clear, height - doorHeight, ESTIMATES.wall),
    AutoMovieEngineVector3.create(
      0,
      (height + doorHeight) / 2,
      returns + ESTIMATES.wall / 2,
    ),
    { color: grey },
  );
  for (const [id, sign] of [
    ["leftDoor", 1],
    ["rightDoor", -1],
  ] as const) {
    const part: string = `${id}-leaf`;
    const x: number = (sign * half) / 2;
    builder.box(
      part,
      AutoMovieEngineVector3.create(half, doorHeight, ESTIMATES.leaf),
      AutoMovieEngineVector3.create(x, doorHeight / 2, ESTIMATES.leaf / 2),
      { color: "#c3c8cd" },
    );
    builder.affordance({
      id,
      kind: "slider",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(x, doorHeight / 2, ESTIMATES.leaf),
        AutoMovieEngineVector3.create(0, 0, 1),
        AutoMovieEngineVector3.create(sign, 0, 0),
      ),
      extent: null,
      travel: half,
      parts: [part],
    });
  }
  const station: number = returns + ESTIMATES.wall + STATION.depth / 2;
  const across: number = half + strip * ESTIMATES.across;
  builder.box(
    "call-station",
    AutoMovieEngineVector3.create(STATION.width, STATION.height, STATION.depth),
    AutoMovieEngineVector3.create(across, d.callHeight, station),
    { color: "#b9bec4" },
  );
  builder.affordance({
    id: "call",
    kind: "button",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(
        across,
        d.callHeight,
        station + STATION.depth / 2,
      ),
      AutoMovieEngineVector3.create(0, 0, 1),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
  });
  builder.affordance({
    id: "entrance",
    kind: "aperture",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, 0, 0),
    ),
    extent: null,
    width: clear,
    height: doorHeight,
  });
  builder.affordance({
    id: "floor",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, 0, middle),
    ),
    extent: null,
    width,
    depth: d.depth,
  });
  return { success: true, value: builder.build(d.mass) };
}

/**
 * A landing call station's faceplate, metres: KONE KSS 280's landing call
 * station, 58 wide, 180 high and 15 thick
 * (https://www.kone.com.au/Images/KONE%20KSS280%20Signalisation_tcm46-17878.pdf).
 */
const STATION: Readonly<IStation> = {
  width: 0.058,
  height: 0.18,
  depth: 0.015,
};

/**
 * The construction sizes no source read gives, metres, each an estimate no act
 * reads and no band declares: `wall`, the car's wall and roof thickness;
 * `leaf`, a door leaf's thickness; `across`, the call station's place across
 * the `+X` front return, as a share of the return's width from the opening,
 * which no source read places and no act reads until a press act places the
 * hand.
 */
const ESTIMATES: Readonly<IEstimates> = {
  wall: 0.05,
  leaf: 0.03,
  across: 0.5,
};

interface IStation {
  width: number;
  height: number;
  depth: number;
}

interface IEstimates {
  wall: number;
  leaf: number;
  across: number;
}
