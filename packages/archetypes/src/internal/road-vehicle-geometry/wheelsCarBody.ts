import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieAffordanceCoupling,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeCar } from "../../vehicles/AutoMovieArchetypeCar";
import { UP } from "../world-axes/UP";
import { CAR_BRIGHT_METAL } from "./CAR_BRIGHT_METAL";
import { CAR_RECIPE_STEER_STEP } from "./CAR_RECIPE_STEER_STEP";
import { CAR_TYRE_RUBBER } from "./CAR_TYRE_RUBBER";
import { CAR_WHEEL_SPINS } from "./CAR_WHEEL_SPINS";
import { CAR_WHEEL_SUSPENSIONS } from "./CAR_WHEEL_SUSPENSIONS";
import type { ICarBodyLayout } from "./ICarBodyLayout";
import { ackermannCarRecipe } from "./ackermannCarRecipe";

/**
 * The road wheels: each on a `knob` that spins it about its axle, the front
 * pair's knobs riding their steering, which follows the steering wheel by its
 * Ackermann angle (`AutoMovieArchetypeCar.ackermann`). Every knob-and-steering
 * chain rides its wheel's vertical suspension `slider` on the chassis, bounded
 * by the drawn `bumpTravel` and `droopTravel`, so a wheel bumps or droops
 * without moving the chassis.
 *
 * @param builder The car under construction.
 * @param l The layout.
 */
export function wheelsCarBody(
  builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeCar.Affordance,
    AutoMovieArchetypeCar.Dimension
  >,
  l: ICarBodyLayout,
): void {
  const wheelbase: number = l.d.wheelbase!;
  const radius: number = l.d.wheelDiameter! / 2;
  const ratio: number = l.d.steeringRatio!;
  const lock: number = l.d.lockTurns! * 180;
  const bump: number = l.d.bumpTravel!;
  const droop: number = l.d.droopTravel!;
  const track: number = 2 * (l.half - 0.08);
  for (const [name, x, z] of [
    ["front-left", 1, wheelbase / 2],
    ["front-right", -1, wheelbase / 2],
    ["rear-left", 1, -wheelbase / 2],
    ["rear-right", -1, -wheelbase / 2],
  ] as const) {
    const centre: IAutoMovieVector3 = AutoMovieEngineVector3.create(
      (x * track) / 2,
      radius,
      z,
    );
    builder.rod(
      `wheel-${name}`,
      radius,
      AutoMovieEngineVector3.create(x * (l.half - 0.18), radius, z),
      AutoMovieEngineVector3.create(x * (l.half + 0.02), radius, z),
      { color: CAR_TYRE_RUBBER, surface: "rubber" },
    );
    builder.box(
      `hub-${name}`,
      AutoMovieEngineVector3.create(0.01, radius * 1.6, 0.05),
      AutoMovieEngineVector3.create(x * (l.half + 0.025), radius, z),
      { color: CAR_BRIGHT_METAL },
    );
    const suspension: AutoMovieArchetypeCar.Affordance =
      CAR_WHEEL_SUSPENSIONS[name];
    builder.affordance({
      id: suspension,
      kind: "slider",
      frame: AutoMovieArchetypeFrame.facing(
        centre,
        AutoMovieEngineVector3.create(0, 0, 1),
        UP,
      ),
      extent: null,
      travel: bump,
      reverse: droop,
    });
    const steer: "frontLeftWheel" | "frontRightWheel" | null =
      name === "front-left"
        ? "frontLeftWheel"
        : name === "front-right"
          ? "frontRightWheel"
          : null;
    if (steer !== null) {
      function angle(steering: number): number {
        return ackermannCarRecipe(steering / ratio, wheelbase, (x * track) / 2);
      }

      // Rows each side of straight, so straight ahead is a row and gives straight wheels exactly.
      const rows: number = Math.ceil(lock / ratio / CAR_RECIPE_STEER_STEP);
      builder.affordance({
        id: steer,
        kind: "wheel",
        frame: AutoMovieArchetypeFrame.facing(
          centre,
          UP,
          AutoMovieEngineVector3.create(0, 0, 1),
        ),
        extent: null,
        travel: ackermannCarRecipe(lock / ratio, wheelbase, track / 2),
        rides: suspension,
        follows: {
          type: "table",
          id: "wheel",
          table: Array.from(
            { length: 2 * rows + 1 },
            (_: unknown, k: number): IAutoMovieAffordanceCoupling.IPoint => {
              const steering: number =
                k === 0
                  ? -lock
                  : k === 2 * rows
                    ? lock
                    : (lock * (k - rows)) / rows;
              return { leader: steering, follower: angle(steering) };
            },
          ),
        },
      });
    }
    builder.affordance({
      id: CAR_WHEEL_SPINS[name],
      kind: "knob",
      frame: AutoMovieArchetypeFrame.facing(
        centre,
        AutoMovieEngineVector3.create(1, 0, 0),
        UP,
      ),
      extent: null,
      travel: 360,
      parts: [`wheel-${name}`, `hub-${name}`],
      rides: steer ?? suspension,
    });
  }
}
