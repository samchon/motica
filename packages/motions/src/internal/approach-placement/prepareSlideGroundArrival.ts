import { AutoMovieEngineFilmTolerance, AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanFlightIncoming } from "../airborne-motion/prepareHumanFlightIncoming";
import { humanPostureHeading } from "../body-kinematics/humanPostureHeading";
import { floor as humanSupportFrameFloor } from "../carrier-support/human-support-frame/floor";
import { prepareHumanMaterialContactFloor } from "../material-contact/posture/prepareHumanMaterialContactFloor";
import { prepareHumanBeneathObservation } from "../reference-frames/prepareHumanBeneathObservation";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

type Bearing = Pick<IAutoMovieMotionHumanContactWindow, "part" | "support" | "region" | "material">;

/** Admit the displayed body at touchdown and retain its incoming tangent. */
export function prepareSlideGroundArrival(
  context: IAutoMovieMotionHumanActionContext,
  part: IAutoMovieMotionHumanBase.ISlide["part"],
  from: number,
  through: number,
): IAutoMovieResult<IGroundSlideArrival, IAutoMovieMotionError, null> {
  const approach = admitHumanNumericRange("approach", from, {
    kind: "range", minimum: 0, maximum: through, unit: "s", open: "maximum",
  });
  if (!approach.success) return approach;
  const { body, entry } = context;
  const height = humanSupportFrameFloor(body, entry);
  const floor = prepareHumanMaterialContactFloor(body, [...body.colliders.bones]);
  const prepared = prepareHumanFlightIncoming(context, through);
  if (!prepared.success) return prepared;
  const warnings: IAutoMovieMotionError[] = [...(prepared.warnings ?? [])];
  const incoming = prepared.value;
  const material = floor(incoming.posture, height);
  if (material === undefined || Math.abs(material.clearance) > AutoMovieEngineFilmTolerance.SITE)
    return refuse("approach", through, "the airborne exterior must meet the ground at the slide start", through);
  const bearing = bearingAt(material.bone);
  if (bearing === undefined) return refuse(
    "part", part, `the first exterior contact of the prepared landing is ${material.bone}`, through,
  );
  const postureAt: ReturnType<typeof prepareHumanBeneathObservation> = prepareHumanBeneathObservation(context);
  const resolution = Math.ceil((through - from) * 120);
  if (!Number.isSafeInteger(resolution)) return refuse(
    "approach", through, "the approach window has no representable sample count", through,
  );
  for (let i = 1; i < resolution; i++) {
    const time = from + ((through - from) * i) / resolution;
    const reading: ReturnType<typeof postureAt> = postureAt(time);
    if (!reading.success) return withContactWarnings(reading, { warnings });
    warnings.push(...(reading.warnings ?? []));
    const posture: IAutoMovieMotionHumanPosture = reading.value;
    const clearance = floor(posture, height)?.clearance;
    if (clearance !== undefined && clearance < -AutoMovieEngineFilmTolerance.SITE)
      return refuse("approach", time, "an exterior body part crosses the plane before the named landing", time, posture.root);
  }
  const velocity = incoming.motion?.((posture) => posture.root);
  if (velocity === undefined) return refuse("approach", through, "the landing must follow a prepared moving display", through);
  const value: IGroundSlideArrival = {
    contact: {
      ...bearing,
      support: { kind: "ground", height },
      material,
    },
    posture: incoming.posture,
    velocity: { ...velocity, y: 0 },
  };
  return withContactWarnings({ success: true, value }, { warnings });

  function bearingAt(bone: AutoMovieHumanoidBone): Pick<Bearing, "part" | "region"> | undefined {
    const torso = bone === "spine" || bone === "chest" || bone === "upperChest";
    if (part === "seat" && bone === "hips") return { part: "seat", region: "seat" };
    if (part === "back" && (torso || bone === "hips")) return { part: "back" };
    if (part === "front" && torso) return { part: "chest" };
    if (part === "leftHip" || part === "rightHip" || part === "leftSide" || part === "rightSide") {
      const left = part === "leftHip" || part === "leftSide";
      const side = left ? "left" : "right";
      const outside = AutoMovieEngineQuaternion.rotateVectorY(
        humanPostureHeading(incoming.posture), { x: left ? 1 : -1, y: 0, z: 0 },
      );
      if (outside < 0) {
        if (bone === "hips") return { part: "seat", region: left ? "hipLeft" : "hipRight" };
        if (bone === `${side}UpperLeg`) return { part: `${side}UpperLeg` };
        if (part === "leftSide" || part === "rightSide") {
          if (torso) return { part: "chest" };
          if (bone === `${side}UpperArm`) return { part: `${side}UpperArm` };
          if (bone === `${side}LowerArm`) return { part: `${side}LowerArm` };
          if (bone === `${side}Shoulder`) return { part: `${side}UpperArm` };
        }
      }
    }
    return undefined;
  }

  function refuse(axis: string, value: unknown, reason: string, time: number, point: IAutoMovieVector3 = incoming.posture.root): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
    return withContactWarnings(refuseHumanMotion({
      kind: "reach", axis, value, reason,
      fix: "match the incoming posture to the named support at the slide start",
    }, context.offset + time, point), { warnings });
  }
}

/** The measured contact, pose and velocity of a slide arrival. */
interface IGroundSlideArrival {
  contact: Bearing;
  posture: IAutoMovieMotionHumanPosture;
  velocity: IAutoMovieVector3;
}
