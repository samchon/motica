import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanFoot,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanFootPoint } from "../../dance-choreography/prepareHumanFootPoint";
import { humanFootHeading } from "../../foot-support/humanFootHeading";
import {
  prepareHumanFootPivotPlacement,
} from "../../foot-support/prepareHumanFootPivotPlacement";
import { humanFrameTurn } from "../../reference-frames/humanFrameTurn";
import { prepareHipJoints } from "../../rider-placement/equestrian/prepareHipJoints";
import { humanFrameForward } from "../crawl/humanFrameForward";
import type { IKneelFootKey } from "./IKneelFootKey";
import type { IKneelKey } from "./IKneelKey";
import type { IKneelKeys } from "./IKneelKeys";
import { KNEEL_SIT_FLEXION } from "./KNEEL_SIT_FLEXION";
import { kneelPlace } from "./kneelPlace";
import { prepareKneelTrailingFoot } from "./prepareKneelTrailingFoot";
import { prepareKneelTuckedFoot } from "./prepareKneelTuckedFoot";
import type { SolveKind } from "./solve-kneel-keys/SolveKind";

/**
 * Solve the key states.
 * Parameter body: The body.
 * Parameter standing: The standing posture the kneel starts from.
 * Parameter kind: On one knee, on both knees or sitting back.
 * Parameter k: The knee that goes down first.
 * Parameter at: The floor point that knee comes down on, world metres; the
 * reverse lunge's when absent.
 * Returns: The key states.
 */
export function solveKneelKeys(
  body: IAutoMovieMotionHumanBody,
  standing: IAutoMovieMotionHumanPosture,
  kind: SolveKind,
  k: AutoMovieHumanSide,
  at?: IAutoMovieVector3,
  filmTime?: number,
): IAutoMovieResult<IKneelKeys, IAutoMovieMotionError, null> {
  const m: IAutoMovieMotionHumanBody["measure"] = body.measure;
  const f: AutoMovieHumanSide = k === "left" ? "right" : "left";
  const yaw: number = standing.yaw;
  const up: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };
  const forward: IAutoMovieVector3 = humanFrameForward(yaw);

  // Standing feet as toes' joints on the floor with their headings.
  function flat(
    side: AutoMovieHumanSide,
  ): IAutoMovieMotionHumanFoot.IPlacement {
    const goal: IAutoMovieHumanLimbGoal = standing.limbs[`${side}Leg`]!;
    return {
      ankle: goal.point,
      rotation: goal.rotation ?? humanFrameTurn(yaw),
    };
  }
  const standingFeet: Record<
    AutoMovieHumanSide,
    IAutoMovieMotionHumanFoot.IPlacement
  > = {
    left: flat("left"),
    right: flat("right"),
  };
  function stood(side: AutoMovieHumanSide): IKneelFootKey {
    const mtp: ReturnType<ReturnType<typeof prepareHumanFootPoint>> =
      prepareHumanFootPoint(body, side, "mtp")();
    return {
      at: mtp(standingFeet[side]),
      heading: humanFootHeading(standingFeet[side].rotation),
      pitch: 0,
      toes: 0,
      planted: true,
    };
  }
  const foot0: Record<AutoMovieHumanSide, IKneelFootKey> = {
    left: stood("left"),
    right: stood("right"),
  };
  function ankleOf(side: AutoMovieHumanSide, foot: IKneelFootKey): IAutoMovieVector3 {
    return prepareHumanFootPivotPlacement(body, side, {
      type: "socket",
      socket: "mtp",
    })(foot.at, foot.heading, foot.pitch).ankle;
  }

  // The kneeling height: the knee joint a shank radius over the floor, the
  // hip joint a thigh above it.
  const knee: number = m.shankRadius;
  const hipY: number = knee + m.thigh;
  const frontAnkle: IAutoMovieVector3 = standingFeet[f].ankle;
  const above: number = hipY - (frontAnkle.y + m.shank);
  const behind: number = Math.sqrt(
    Math.max(0, m.thigh * m.thigh - above * above),
  );
  const hipsAt: ReturnType<typeof prepareHipJoints> = prepareHipJoints(body);
  const rest: Record<AutoMovieHumanSide, IAutoMovieVector3> = hipsAt(
    { x: 0, y: 0, z: 0 },
    humanFrameTurn(yaw),
  );
  const standingHips: Record<AutoMovieHumanSide, IAutoMovieVector3> =
    hipsAt(standing.root, humanFrameTurn(yaw));
  const placed: ReturnType<typeof kneelPlace> = kneelPlace({
    body,
    hip: standingHips[k],
    front: frontAnkle,
    forward,
    behind,
    height: hipY,
    across: AutoMovieEngineVector3.subtract(rest[f], rest[k]),
    ...(at === undefined ? {} : { at }),
  }, filmTime);
  if (!placed.success) return placed;
  const hipK: IAutoMovieVector3 = placed.value;
  const rootKneel: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
    hipK,
    rest[k],
  );

  const kneeK: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
    hipK,
    AutoMovieEngineVector3.scale(up, m.thigh),
  );
  const backFoot: IKneelFootKey = prepareKneelTuckedFoot(body, k)(
    kneeK,
    yaw,
    foot0[k].at.y,
  );

  function feet(front: IKneelFootKey): IKneelKey["feet"] {
    return f === "left"
      ? { left: front, right: backFoot }
      : { left: backFoot, right: front };
  }
  // A front foot the knee came down ahead of trails it on its toes.
  const trail: IKneelFootKey = prepareKneelTrailingFoot(body, f)(
    AutoMovieEngineVector3.add(rootKneel, rest[f]),
    foot0[f],
    forward,
  );
  const keys: IKneelKey[] = [
    { root: standing.root, feet: foot0 },
    { root: rootKneel, feet: feet(trail) },
    { root: rootKneel, feet: feet(trail) },
  ];
  if (kind !== "one") {
    const secondFoot: IKneelFootKey = prepareKneelTuckedFoot(body, f)(
      { ...AutoMovieEngineVector3.add(rootKneel, rest[f]), y: knee },
      yaw,
      foot0[f].at.y,
    );
    keys.push({ root: rootKneel, feet: feet(secondFoot) });
    if (kind === "sitBack") {
      // Only sitting back turns the thigh about the knee to SIT degrees.
      const shankDir: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
        AutoMovieEngineVector3.subtract(ankleOf(k, backFoot), kneeK),
      );
      const across: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
        AutoMovieEngineVector3.cross(shankDir, up),
      );
      const normal: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
        AutoMovieEngineVector3.cross(across, shankDir),
      );
      const open: number = ((180 - KNEEL_SIT_FLEXION) * Math.PI) / 180;
      const hipSit: IAutoMovieVector3 = AutoMovieEngineVector3.add(
        kneeK,
        AutoMovieEngineVector3.scale(
          AutoMovieEngineVector3.add(
            AutoMovieEngineVector3.scale(shankDir, Math.cos(open)),
            AutoMovieEngineVector3.scale(normal, Math.sin(open)),
          ),
          m.thigh,
        ),
      );
      keys.push({
        root: AutoMovieEngineVector3.subtract(hipSit, rest[k]),
        feet: feet(secondFoot),
      });
    }
  }
  const value: IKneelKeys = {
    keys,
    forward,
    rest,
    pivot: AutoMovieEngineVector3.subtract(kneeK, rest[k]),
    extension: Math.min(
      1,
      AutoMovieEngineVector3.length(
        AutoMovieEngineVector3.subtract(frontAnkle, standingHips[f]),
      ) /
        (m.thigh + m.shank),
    ),
  };
  return { success: true, value };
}
