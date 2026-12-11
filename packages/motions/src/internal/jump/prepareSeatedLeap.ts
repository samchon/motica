import {
  AutoMovieEngineAir,
  AutoMovieEngineGravity,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionFrameSample,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieMotionHumanFlight,
  IAutoMovieMotionHumanPosture,
  IAutoMovieRigidTransform,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { ZERO } from "../reference-frames/ZERO";
import { prepareExternalHumanFrame } from "../reference-frames/prepareExternalHumanFrame";
import { prepareHumanBeneathObservation } from "../reference-frames/prepareHumanBeneathObservation";
import type { ISeatedLeap } from "./ISeatedLeap";
import type { ISeatedLeapCarry } from "./ISeatedLeapCarry";
import { prepareJumpLanding } from "./prepareJumpLanding";
import { prepareSeatedLeapCarriage } from "./prepareSeatedLeapCarriage";
import { seatedLeapNoFlight } from "./seatedLeapNoFlight";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";

/**
 * Adapt AutoMovie eb9a001caed3a263b994c92a27c0cd49d8ac988f,
 * lexicon/internal/HumanUnseat.ts and HumanUnseatFlight.ts: release at the
 * carried point's speed and solve its next descending root-plane crossing.
 */
export function prepareSeatedLeap(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanFlight.IMeasureLeap,
): IAutoMovieResult<ISeatedLeap, IAutoMovieMotionError, null> {
  const { seat, time, push }: IAutoMovieMotionHumanFlight.IMeasureLeap = props;
  const first: number = Math.max(0, context.entry.time - context.offset);
  const released = admitHumanNumericRange("time", time, {
    kind: "range", minimum: first, maximum: null, unit: "s",
  });
  if (!released.success) return released;
  const support: IAutoMovieMotionHumanEntryState.ISupport | undefined =
    context.entry.supports.find(
      (item: IAutoMovieMotionHumanEntryState.ISupport): boolean =>
        item.part === "seat" && item.kind === "seat",
    );
  if (context.entry.base.kind !== "seated" || seat.entity === undefined ||
      support?.support.kind !== "prop" || support.support.subject !== seat.entity || support.support.point !== seat.site)
    return refuseHumanMotion({
      kind: "base", axis: "seat", value: seat,
      reason: "the displayed entry does not bear on this carrying seat",
      fix: "enter from a seated action that names this exact prop site",
    }, context.offset + time, context.entry.posture.root);
  const carrier: ReturnType<typeof prepareExternalHumanFrame> = prepareExternalHumanFrame(context, seat);
  const releasedAt: ReturnType<typeof carrier.sample> = carrier.sample(time);
  if (!releasedAt.success) return releasedAt;
  const sample: IAutoMovieMotionFrameSample = releasedAt.value;
  const basis: IAutoMovieRigidTransform = sample.transform;
  const entered: ReturnType<ReturnType<typeof prepareHumanBeneathObservation>> =
    prepareHumanBeneathObservation(context)(time);
  if (!entered.success) return withContactWarnings(entered, releasedAt);
  let entry: IAutoMovieMotionHumanPosture = entered.value;
  let carry: ISeatedLeapCarry | undefined;
  const opening: ReturnType<typeof carrier.at> | undefined =
    time !== first && (context.beneath?.length ?? 0) === 0 ? carrier.at(first) : undefined;
  if (opening !== undefined) {
    if (!opening.success) return withContactWarnings(opening, releasedAt, entered);
    const place: (frame: IAutoMovieRigidTransform) => IAutoMovieMotionHumanPosture = prepareSeatedLeapCarriage(
      entry,
      opening.value,
    );
    carry = {
      start: first,
      read: (t: number): IAutoMovieMotionHumanPosture => place(carrier.pose(t)),
      support: support.support,
    };
    entry = place(basis);
  }
  const arm: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
    entry.root,
    basis.position,
  );
  const carried: IAutoMovieVector3 = AutoMovieEngineVector3.add(
    sample.velocity,
    AutoMovieEngineVector3.cross(sample.angularVelocity, arm),
  );
  const velocity: IAutoMovieVector3 = push === undefined
    ? carried
    : AutoMovieEngineVector3.add(
        carried,
        AutoMovieEngineQuaternion.rotateVector(basis.rotation, push),
      );
  const geometry: ISeatedLeap["geometry"] = prepareJumpLanding(context.body, ZERO, entry.yaw, 0, context.body.upright.lean, false)(
    0,
  );
  const drop: number = entry.root.y - geometry.touched.y;
  const g: number = AutoMovieEngineGravity.STANDARD;
  const discriminant: number = velocity.y ** 2 + 2 * g * drop;
  if (drop < 0 || discriminant <= 0)
    return withContactWarnings(seatedLeapNoFlight(drop, context.offset + time, entry.root), releasedAt, entered, opening);
  const descending: number = Math.sqrt(discriminant);
  const duration: number = velocity.y < 0
    ? (2 * drop) / (descending - velocity.y)
    : (velocity.y + descending) / g;
  if (duration <= 0)
    return withContactWarnings(seatedLeapNoFlight(drop, context.offset + time, entry.root), releasedAt, entered, opening);
  const flight: ISeatedLeap["flight"] = AutoMovieEngineAir.prepareProjectile({
    origin: entry.root,
    velocity,
    gravity: { x: 0, y: -g, z: 0 },
  });
  const arrived: IAutoMovieVector3 = flight(duration).position;
  const landing: IAutoMovieVector3 = {
    x: arrived.x - geometry.touched.x,
    y: 0,
    z: arrived.z - geometry.touched.z,
  };
  const value: ISeatedLeap = {
    measure: { duration, velocity, landing },
    entry,
    geometry,
    flight,
    ...(carry === undefined ? {} : { carry }),
    approach: {
      ...entry,
      pitch: 0,
      roll: 0,
      joints: { ...entry.joints, hips: [0, 0, 0] },
    },
  };
  return withContactWarnings({ success: true, value }, releasedAt, entered, opening);
}
