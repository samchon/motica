import { AutoMovieEngineBoneIndex, AutoMovieEngineKinematics, AutoMovieEngineVector3 } from "@automovie/engine";
import type { AutoMovieHumanSide, IAutoMovieMotionError, IAutoMovieMotionHumanActionContext, IAutoMovieResult, IAutoMovieVector3 } from "@automovie/interface";

import { preparePoseBones } from "../../body-kinematics/preparePoseBones";
import { prepareHumanFrame } from "../../floor-support/crawl/prepareHumanFrame";
import { prepareHumanFootOffset } from "../../jump/prepareHumanFootOffset";
import type { IObstacle } from "../../obstacle-clearance/human-obstacle/IObstacle";
import { BEYOND } from "../BEYOND";
import { HIGH } from "../HIGH";
import { LOW } from "../LOW";
import { STRIDE } from "../STRIDE";
import { prepareStandFeet } from "../prepareStandFeet";
import type { IStart } from "./IStart";
import { admitHumanNumericRange } from "../../human-refusal-diagnostics/admitHumanNumericRange";
import { humanValidationFailure } from "../../human-refusal-diagnostics/humanValidationFailure";

/** Measure near-edge placement against the entered soles and far-side reach. */
export function measureStart(
  context: IAutoMovieMotionHumanActionContext,
  obstacle: IObstacle,
  lead: AutoMovieHumanSide,
): IAutoMovieResult<IStart, IAutoMovieMotionError, null> {
  const { body, entry } = context;
  const { yaw } = entry.posture;
  const m = body.measure;
  const height: IAutoMovieResult<number, IAutoMovieMotionError, null> = admitHumanNumericRange("obstacle", obstacle.height, {
    kind: "range", minimum: 0, maximum: HIGH * m.hipHeight, unit: "m",
  });
  if (!height.success)
    return humanValidationFailure(context, height.errors, 0, obstacle.at);
  const feet = prepareStandFeet(body)(entry, yaw).flat;
  const centre = AutoMovieEngineVector3.mean([feet.left, feet.right]);
  const origin: IAutoMovieVector3 = { ...centre, y: centre.y - m.ankleHeight };
  const framed = prepareHumanFrame({ origin, yaw });
  const toes = [body.surfaces.sockets.toeLeft, body.surfaces.sockets.toeRight];
  const entered = preparePoseBones(body, toes.map(({ bone }) => bone))(entry.pose);
  const minimum: number = Math.max(...toes.map((socket) => {
    const place = AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint(socket);
    return framed.local(place(entered[AutoMovieEngineBoneIndex[socket.bone]]!)).z;
  }));
  const leg: number = m.thigh + m.shank;
  const trail = lead === "left" ? "right" : "left";
  const heelRoom: number = BEYOND * m.footLength - prepareHumanFootOffset(body, lead, "heel")().z;
  const farthestLanding: number = framed.local(feet[trail]).z + STRIDE * 2 *
    Math.sqrt(Math.max(0, leg * leg - (LOW * m.hipHeight - m.ankleHeight) ** 2));
  const maximum: number = Math.min(leg, farthestLanding - obstacle.depth - heelRoom);
  if (maximum < minimum)
    return humanValidationFailure(context, [{
      kind: "parameter", axis: "obstacle", value: obstacle.depth,
      reason: "the obstacle leaves no room for this body to start before it and land beyond it",
      fix: "choose a shallower obstacle",
    }], 0, obstacle.at);
  return {
    success: true,
    value: {
      origin, feet, framed, leg, heelRoom, farthestLanding,
      standOff: {
        minimum,
        maximum,
        actual: framed.local(obstacle.at).z,
      },
    },
  };
}
