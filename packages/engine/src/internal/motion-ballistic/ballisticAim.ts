import type { IAutoMovieResult } from "@automovie/interface";

import type { AutoMovieEngineMotionBallistic } from "../../motion/AutoMovieEngineMotionBallistic";
import type { IKernelRefusal } from "../motion-validation/IKernelRefusal";
import { AutoMovieEngineAir } from "../../physics/AutoMovieEngineAir";
import type { ISceneFlightData } from "./ISceneFlightData";
import type { IStagedRound } from "./IStagedRound";
import { SCENE_FLIGHT } from "./SCENE_FLIGHT";
import { refuseAim } from "./refuseAim";

export function ballisticAim(
  input: AutoMovieEngineMotionBallistic.IAim | AutoMovieEngineMotionBallistic.ISceneFlight,
  target: (string) | undefined,
  launchSpeed: (number) | undefined,
  arc: (AutoMovieEngineMotionBallistic.IAim["arc"]) | undefined,
):
  | IAutoMovieResult.ISuccess<AutoMovieEngineMotionBallistic.ILaunch, never>
  | IKernelRefusal<AutoMovieEngineMotionBallistic.AimRefusal> {
  const speed: number = launchSpeed ?? (input as AutoMovieEngineMotionBallistic.IAim).speed;
  if (speed <= 0)
    return refuseAim("speed", speed, "Supply a positive launch speed.");
  const data: ISceneFlightData | undefined =
    input !== null &&
    typeof input === "object" &&
    Object.prototype.hasOwnProperty.call(input, SCENE_FLIGHT)
      ? (input as Partial<AutoMovieEngineMotionBallistic.ISceneFlight>)[
          SCENE_FLIGHT
        ]
      : undefined;
  const round: IStagedRound | undefined =
    target === undefined ? undefined : data?.colliders.get(target);
  if (data === undefined || round === undefined)
    return refuseAim(
      "target",
      0,
      "Bind an in-film sports-ball or loose-prop launch and a bounded scene target before solving.",
    );
  if (speed === Infinity)
    return refuseAim("speed", speed, "Supply a finite launch speed.");
  if (data.projectile.drag !== undefined)
    return refuseAim(
      "lead",
      0,
      "Use a drag-free launch for a fixed-speed aim.",
    );
  const solved: AutoMovieEngineMotionBallistic.ILaunch | null =
    AutoMovieEngineAir.prepareSolveBallisticLaunch(
      data.projectile.origin,
      speed,
      data.projectile.gravity,
      arc,
    )(round.centre);
  return solved !== null && solved.time <= data.duration
    ? { success: true, value: solved }
    : refuseAim(
        "range",
        speed,
        "Place the target within the range of the launch and its film interval.",
      );
}
