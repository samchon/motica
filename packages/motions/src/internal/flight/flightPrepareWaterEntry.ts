import { withContactWarnings } from "../partner-contact/withContactWarnings";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineGravity,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanFlight,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepare as prepareHumanFlightWaterImmersionPrepare } from "../airborne-motion/prepare-human-flight-water-immersion/prepare";
import type { IHumanPoseBones } from "../body-kinematics/IHumanPoseBones";
import { prepareAssembleHumanPosture } from "../body-kinematics/prepareAssembleHumanPosture";
import { prepareHumanPostureRawTranslated } from "../body-kinematics/prepareHumanPostureRawTranslated";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { prepareDisplacement } from "./prepareDisplacement";
import { waterEntrySupport } from "./waterEntrySupport";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";

/**
 * Prepare a hands-first crossing of a horizontal water plane.
 */
export function flightPrepareWaterEntry(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanFlight.IWaterEntry,
): IAutoMovieResult<IAutoMovieMotionHumanFlight.IWaterEntryPrepared, IAutoMovieMotionError, null> {
  const { body, entry } = context;
  const { support, water, release, takeoff, shape } = props;
  const velocity: IAutoMovieVector3 = { ...props.velocity };
  const ankleHeight: number =
    (entry.feet.left.ankle.y + entry.feet.right.ankle.y) / 2 -
    body.rest[AutoMovieEngineBoneIndex.leftFoot]!.y;
  const surface = waterEntrySupport(context, support);
  if (!surface.success) return surface;
  const height = surface.value;
  if (
    !entry.feet.left.planted ||
    !entry.feet.right.planted ||
    entry.posture.root.y <= water ||
    height <= water ||
    Math.abs(ankleHeight - height) > AutoMovieEngineFilmTolerance.SITE
  )
    return withContactWarnings(refuseHumanMotion({
      kind: "base",
      axis: "base",
      value: entry.base.kind,
      feasible: { kind: "alternatives", values: ["standing"] },
      reason:
        "a dive leaves a level support above water from two planted feet",
      fix: "stage both feet on the declared launch support above water",
    }, entry.time, entry.posture.root), surface);
  const gravity: number = props.gravity ?? AutoMovieEngineGravity.STANDARD;
  const downward = admitHumanNumericRange("gravity", gravity, {
    kind: "range", minimum: 0, maximum: null, unit: "m/s²", open: "minimum",
  });
  if (!downward.success) return withContactWarnings(downward, surface);
  if (release < 0)
    return withContactWarnings(refuseHumanMotion({
      kind: "parameter",
      axis: "release",
      value: release,
      reason: "the feet cannot leave before the action starts",
      fix: "give a release at or after zero seconds",
    }), surface);
  if (
    Object.values(takeoff.limbs).some((goal) => goal !== undefined) ||
    Object.values(shape.limbs).some((goal) => goal !== undefined)
  )
    return withContactWarnings(refuseHumanMotion({
      kind: "parameter",
      axis: "shape",
      value: "limb goal",
      reason: "the ballistic keys move with the hips after the feet leave",
      fix: "key the release and entry limbs with direct joint angles",
    }), surface);

  const assemble: ReturnType<typeof prepareAssembleHumanPosture> =
    prepareAssembleHumanPosture(body);
  const launchAt: IHumanPoseBones = preparePoseBones(body, [
    "hips",
    "leftHand",
    "rightHand",
  ]);
  const shapeAt: IHumanPoseBones = preparePoseBones(body, [
    "hips",
    "leftHand",
    "rightHand",
    "head",
    "leftFoot",
    "rightFoot",
  ]);
  const origin: IAutoMovieResolvedBones = launchAt(assemble(takeoff).pose);
  const markers: IAutoMovieResolvedBones = shapeAt(assemble(shape).pose);
  const launchHips: IAutoMovieVector3 =
    origin[AutoMovieEngineBoneIndex.hips]!.worldPosition;
  const shapeHips: IAutoMovieVector3 =
    markers[AutoMovieEngineBoneIndex.hips]!.worldPosition;
  const left: IAutoMovieVector3 =
    markers[AutoMovieEngineBoneIndex.leftHand]!.worldPosition;
  const right: IAutoMovieVector3 =
    markers[AutoMovieEngineBoneIndex.rightHand]!.worldPosition;
  const hand: IAutoMovieMotionHumanFlight.IWaterEntryPrepared["hand"] =
    left.y <= right.y ? "leftHand" : "rightHand";
  const wrist: IAutoMovieVector3 = hand === "leftHand" ? left : right;
  if (
    Math.min(
      origin[AutoMovieEngineBoneIndex.leftHand]!.worldPosition.y,
      origin[AutoMovieEngineBoneIndex.rightHand]!.worldPosition.y,
    ) <= water ||
    wrist.y >= Math.min(
      markers[AutoMovieEngineBoneIndex.head]!.worldPosition.y,
      markers[AutoMovieEngineBoneIndex.leftFoot]!.worldPosition.y,
      markers[AutoMovieEngineBoneIndex.rightFoot]!.worldPosition.y,
    )
  )
    return withContactWarnings(refuseHumanMotion({
      kind: "reach",
      axis: "shape",
      value: hand,
      reason:
        "both wrists leave dry and a wrist must lead the head and feet into water",
      fix: "key a dry takeoff and a hands-first entry posture",
    }), surface);
  const drop: number = launchHips.y + (wrist.y - shapeHips.y) - water;
  const apex = admitHumanNumericRange(
    "launch apex above entry plane", drop + (velocity.y * velocity.y) / (2 * gravity),
    { kind: "range", minimum: 0, maximum: null, unit: "m", open: "minimum" },
  );
  if (!apex.success) return withContactWarnings(apex, surface);
  const speed: number = Math.sqrt(2 * gravity * apex.value);
  const duration = admitHumanNumericRange(
    "water entry after release",
    velocity.y < 0 && drop > 0
      ? (2 * drop) / (speed - velocity.y)
      : (velocity.y + speed) / gravity,
    { kind: "range", minimum: 0, maximum: null, unit: "s", open: "minimum" },
  );
  if (!duration.success) return withContactWarnings(duration, surface);
  const time: number = release + duration.value;
  const displacement: (time: number) => IAutoMovieVector3 =
    prepareDisplacement(release, velocity, gravity);
  function hipsAt(at: number): IAutoMovieVector3 {
    return AutoMovieEngineVector3.add(launchHips, displacement(at));
  }
  const hips: IAutoMovieVector3 = hipsAt(time);
  const delta: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
    hips,
    shapeHips,
  );
  const contacts: readonly IAutoMovieMotionHumanContactWindow[] = (
    ["leftFoot", "rightFoot"] as const
  ).map(
    (part): IAutoMovieMotionHumanContactWindow => ({
      part,
      kind: "plant",
      start: 0,
      end: release / time,
      support,
    }),
  );
  const measured: Omit<
    IAutoMovieMotionHumanFlight.IWaterEntryPrepared,
    "prepareImmersion"
  > = {
    time,
    bracket: { start: time, end: time },
    posture: prepareHumanPostureRawTranslated(shape)(
      AutoMovieEngineVector3.add(shape.root, delta),
    ),
    hand,
    point: AutoMovieEngineVector3.add(wrist, delta),
    hips,
    velocity: { x: velocity.x, y: -speed, z: velocity.z },
    event: { name: "waterEntry", time },
    contacts,
    hipsAt,
  };
  return { ...surface, value: {
    ...measured,
    prepareImmersion: prepareHumanFlightWaterImmersionPrepare(
      release,
      measured,
      markers,
      wrist.y,
      context.offset,
    ),
  } };
}
