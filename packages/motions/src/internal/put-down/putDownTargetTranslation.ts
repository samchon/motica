import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionHumanPutDown,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { readHumanPropBinding } from "../human-performance-reading/readHumanPropBinding";
import type { IPutDownTargetTrack } from "./IPutDownTargetTrack";
import { admitPutDownRigidFrame } from "./preparePutDownTargetRequireRigid";
import { readPutDownTargetSocketFrame } from "./preparePutDownTargetSocketFrame";
import { readPutDownTargetWorldSocket } from "./preparePutDownTargetWorldSocket";
import { putDownTargetTrack } from "./putDownTargetTrack";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Admit horizontal translation of a directly placed rigid receiver. The
 * displayed socket is checked at intervals of at most 1/120 s, including when
 * it rides an authored track through initial prop mounts. Fixed sockets keep
 * their original placement path.
 * Parameter context: The placement and its film-clock prop readers.
 * Parameter duration: Full placement duration, in seconds.
 * Parameter aperture: The optional registered insertion path.
 * Returns: The displacement from entry as a function of local seconds, or
 * undefined for fixed destinations.
 * When motion leaves the admitted path or the
 * displayed socket lacks a rigid authored carrier.
 */
export function putDownTargetTranslation(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanPutDown.IParams>,
  duration: number,
  aperture: IAutoMovieVector3 | undefined,
): IAutoMovieResult<((t: number) => IAutoMovieVector3) | undefined, IAutoMovieMotionError, null> {
  const onto: IAutoMovieMotionHumanPutDown.IParams["onto"] =
    context.params.onto;
  if (onto === undefined) return { success: true, value: undefined };
  const bound: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, onto.prop);
  if (!bound.success) return bound;
  const receiver: IAutoMovieMotionHumanPropReader = bound.value;
  const track: ReturnType<typeof putDownTargetTrack> = putDownTargetTrack(context, receiver);
  if (!track.success) return track;
  const carrier: IPutDownTargetTrack | undefined = track.value;
  const socket: ReturnType<typeof readPutDownTargetWorldSocket> = readPutDownTargetWorldSocket(receiver, onto.point);
  const mounts: readonly ReturnType<typeof readPutDownTargetSocketFrame>[] = (carrier?.mounts ?? []).map(({ parent, point }) => readPutDownTargetSocketFrame(parent, point));
  const entered: ReturnType<typeof socket> = socket(context.offset);
  const finished: ReturnType<typeof socket> = socket(context.offset + duration);
  const warnings: IAutoMovieMotionError[] = [...(entered.warnings ?? []), ...(finished.warnings ?? [])];
  if (!entered.success || !finished.success) return {
    success: false,
    value: null,
    errors: [...(entered.success ? [] : entered.errors), ...(finished.success ? [] : finished.errors)],
    warnings,
  };
  const entry: IAutoMovieRigidTransform = entered.value;
  const end: IAutoMovieRigidTransform = finished.value;
  const velocity: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
    AutoMovieEngineVector3.subtract(end.position, entry.position),
    1 / duration,
  );
  const samples: number = Math.ceil(duration * 120);
  function samePosition(a: IAutoMovieVector3, b: IAutoMovieVector3): boolean {
    return (
      AutoMovieEngineVector3.length(AutoMovieEngineVector3.subtract(a, b)) <=
      1e-6
    );
  }
  const carrierEntry: IAutoMovieRigidTransform | undefined =
    carrier?.reader.frame(context.offset);
  let moving: boolean = false;
  let followsCarrier: boolean = true;
  for (let index: number = 0; index <= samples; ++index) {
    const t: number = (index / samples) * duration;
    const filmTime: number = context.offset + t;
    const sampled: ReturnType<typeof socket> = index === 0 ? entered : index === samples ? finished : socket(filmTime);
    if (index > 0 && index < samples) warnings.push(...(sampled.warnings ?? []));
    if (!sampled.success) return { ...sampled, warnings };
    const frame: IAutoMovieRigidTransform = sampled.value;
    const expected: IAutoMovieVector3 = AutoMovieEngineVector3.add(
      entry.position,
      AutoMovieEngineVector3.scale(velocity, t),
    );
    moving ||= !samePosition(frame.position, entry.position);
    if (
      Math.abs(frame.position.y - entry.position.y) > 1e-6 ||
      !samePosition(frame.position, expected) ||
      AutoMovieEngineQuaternion.angle(entry.rotation, frame.rotation) > 1e-6
    )
      return { ...refuseHumanMotion({
        kind: "parameter",
        axis: "onto",
        value: onto.prop,
        reason: `the receiving socket leaves its horizontal constant-velocity track at ${filmTime} s`,
        fix: "give the receiver a fixed rotation and a constant horizontal velocity throughout the placement",
      }, filmTime, frame.position), warnings };

    // Compare the displayed socket with its declared carrier's translation.
    // A hand or articulation taking over the socket cannot borrow that track.
    if (carrier !== undefined && carrierEntry !== undefined) {
      const carried: IAutoMovieRigidTransform = carrier.reader.frame(filmTime);
      const checked: ReturnType<typeof admitPutDownRigidFrame> = admitPutDownRigidFrame(carrier.reader.prop.subject, carried, filmTime);
      const placed: readonly ReturnType<ReturnType<typeof readPutDownTargetSocketFrame>>[] = mounts.map((mount) => mount(filmTime));
      warnings.push(...(checked.warnings ?? []), ...placed.flatMap((mount) => mount.warnings ?? []));
      const mountErrors: readonly IAutoMovieMotionError[] = placed.flatMap((mount) => mount.success ? [] : mount.errors);
      if (!checked.success || mountErrors.length !== 0) return {
        success: false,
        value: null,
        errors: [...(checked.success ? [] : checked.errors), ...mountErrors],
        warnings,
      };
      followsCarrier &&=
        samePosition(
          AutoMovieEngineVector3.subtract(
            carried.position,
            carrierEntry.position,
          ),
          AutoMovieEngineVector3.subtract(frame.position, entry.position),
        ) &&
        AutoMovieEngineQuaternion.angle(
          carrierEntry.rotation,
          carried.rotation,
        ) <= 1e-6;
    }
  }
  if (!moving) return { success: true, value: undefined, ...(warnings.length === 0 ? {} : { warnings }) };
  if (
    aperture !== undefined ||
    carrier === undefined ||
    !followsCarrier ||
    context.entry.holds.left === onto.prop ||
    context.entry.holds.right === onto.prop ||
    receiver.prop.soft !== undefined ||
    (receiver.prop.hasArticulations ?? receiver.prop.articulate !== undefined)
  )
    return { ...refuseHumanMotion({
      kind: "parameter",
      axis: "onto",
      value: onto.prop,
      reason:
        "the moving socket requires direct placement on a rigid receiver carried by an authored track",
      fix: "use a rigid tracked receiver for direct placement, or keep the socket static until withdrawal",
    }, context.offset), warnings };
  const value: (t: number) => IAutoMovieVector3 = (t: number): IAutoMovieVector3 =>
    AutoMovieEngineVector3.scale(velocity, t);
  return { success: true, value, ...(warnings.length === 0 ? {} : { warnings }) };
}
