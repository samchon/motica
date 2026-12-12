import {
  AutoMovieEngineMotionSampling,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
  type AutoMovieEngineRigidCarrierSample,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanMountRider,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionHumanRide,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareRoot as seatedPrepareRoot } from "../../seated-placement/seated/prepareRoot";
import { prepareSocket as seatedPrepareSocket } from "../../seated-placement/seated/prepareSocket";
import { prepareFixedSeatGripPosture } from "../equestrian/prepareFixedSeatGripPosture";
import { prepareFixedSeatGripReach } from "../equestrian/prepareFixedSeatGripReach";
import { prepareFixedSeatWorkingPostures } from "../equestrian/prepareFixedSeatWorkingPostures";
import { HUMAN_MOUNT_RIDER_LEAN } from "../mount-transfers/HUMAN_MOUNT_RIDER_LEAN";
import { addHumanSpineFlexion } from "../mount-transfers/addHumanSpineFlexion";
import { prepareHumanMountReachReach } from "../mount-transfers/prepareHumanMountReachReach";
import { prepareHumanMountRiderWrist } from "../mount-transfers/prepareHumanMountRiderWrist";
import type { Grips } from "./HumanRideHands-operations/Grips";
import type { IAcross } from "./HumanRideHands-operations/IAcross";
import type { ICrossed } from "./HumanRideHands-operations/ICrossed";
import type { IHeld } from "./HumanRideHands-operations/IHeld";
import type { IReader } from "./HumanRideHands-operations/IReader";
import type { OfBowAngles } from "./HumanRideHands-operations/OfBowAngles";
import { PELVIC_LEAN } from "./HumanRideHands-operations/PELVIC_LEAN";
import { ROWING } from "./HumanRideHands-operations/ROWING";
import type { IHumanRideHandsHandle } from "./IHumanRideHandsHandle";
import type { IHumanRideHandsHands } from "./IHumanRideHandsHands";
import type { IHumanRideHandsMaterialGrip } from "./IHumanRideHandsMaterialGrip";
import type { IHumanRideHandsShown } from "./IHumanRideHandsShown";
import { closeRideHandGrips } from "./closeRideHandGrips";
import { crossRideReinGrip } from "./crossRideReinGrip";
import { measureRidePalmDepthHandles } from "./measureRidePalmDepthHandles";
import { readRideHandles } from "./readRideHandles";
import { sideRideGrips } from "./sideRideGrips";

/**
 * Read the hands of a ride.
 * Parameter context: The ride's context, for the body, the start and the hands
 * asked.
 * Parameter on: The support's subject id.
 * Parameter support: The support.
 * Parameter riding: The seated posture the ride is entered with.
 * Parameter origin: The support's frame when the ride begins.
 * Parameter take: Seconds a hand takes to reach what it holds.
 * Parameter shown: For a law entered with hands already holding: the pose displayed
 * where the plan begins and the hands that hold there. Each such rein keeps
 * the crossing it is displayed with (`crossRideReinGrip`); none when every
 * hand takes its hold.
 * Returns: The hands.
 * When a hand names a point the support lacks, the
 * support declares no colliders to close on, or no crossing of a rein the
 * hand takes lies within its arm's ranges.
 */
export function HumanRideHands(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanRide.IParams>,
  on: string,
  support: IAutoMovieMotionHumanPropReader,
  riding: IAutoMovieMotionHumanPosture,
  origin: IAutoMovieRigidTransform,
  take: number,
  playback?: ReturnType<typeof AutoMovieEngineRigidCarrierSample.playback>,
  shown?: IHumanRideHandsShown,
): IAutoMovieResult<IHumanRideHandsHands, IAutoMovieMotionError, null> {
  const read: ReturnType<typeof readRideHandles> =
    readRideHandles(context.body, on, support, context.params.hands, context.offset);
  if (!read.success) return read;
  const handles: Partial<Record<AutoMovieHumanSide, IHumanRideHandsHandle>> = read.value;
  const warnings: IAutoMovieMotionError[] = [...(read.warnings ?? [])];

  const base = context.entry.base;
  const fixedSeat: boolean =
    base.kind === "seated" && base.seat?.workingSeat === true;
  // In fixed-seat rowing most thorax inclination comes from the pelvic
  // swing (Agius et al. 2023, §4.1), about the seat that stays planted.
  const bearing: IAutoMovieVector3 = seatedPrepareSocket(context.body)(riding);
  const rooted: ReturnType<typeof seatedPrepareRoot> = seatedPrepareRoot(
    context.body,
  );
  function pitchAboutSeat(
    source: IAutoMovieMotionHumanPosture,
    degrees: number,
  ): IAutoMovieMotionHumanPosture {
    if (degrees === 0) return source;
    const angles: Pick<IAutoMovieMotionHumanPosture, OfBowAngles> = {
      yaw: source.yaw,
      pitch: source.pitch + degrees,
      roll: source.roll,
    };
    return {
      ...source,
      ...angles,
      root: rooted(bearing, angles),
    };
  }
  const bow: (degrees: number) => IAutoMovieMotionHumanPosture = fixedSeat
    ? (degrees: number): IAutoMovieMotionHumanPosture =>
        pitchAboutSeat(riding, degrees)
    : (degrees: number): IAutoMovieMotionHumanPosture =>
        degrees === 0 ? riding : addHumanSpineFlexion(riding, degrees);
  // The hands that hold, left first, each with its handle.
  const held: IHeld[] = [];
  if (handles.left !== undefined)
    held.push({ side: "left", left: true, handle: handles.left });
  if (handles.right !== undefined)
    held.push({ side: "right", left: false, handle: handles.right });
  const holding: AutoMovieHumanSide[] = held.map(
    ({ side }: IHeld): AutoMovieHumanSide => side,
  );

  // Each round riding handle's palm depth on a fixed seat, measured once.
  const depths: Partial<Record<AutoMovieHumanSide, number>> =
    measureRidePalmDepthHandles(context.body, handles, holding, fixedSeat);
  if (depths.left !== undefined) handles.left!.palmDepth = depths.left;
  if (depths.right !== undefined) handles.right!.palmDepth = depths.right;

  const reach: (
    points: Partial<Record<AutoMovieHumanSide, IAutoMovieVector3>>,
  ) => number = prepareHumanMountReachReach(
    context.body,
    fixedSeat ? ROWING : undefined,
  )(riding, holding, bow);
  const wrist = prepareHumanMountRiderWrist(context.body);

  const seat: IAutoMovieAffordance | undefined =
    fixedSeat && holding.length === 2
      ? support.prop.affordances?.find(
          (a: IAutoMovieAffordance): boolean => a.id === context.params.seat,
        )
      : undefined;
  const check: ReturnType<typeof prepareFixedSeatGripReach> =
    seat === undefined
      ? undefined
      : prepareFixedSeatGripReach(context.body, riding, seat, origin);

  // What a hand holds, where the support has it at a film second: the point and its normal, and the axis a handle is wrapped about, its frame's +X, carried with the support.
  function prepareGripAt(
    source: IHumanRideHandsHandle,
  ): (
    film: number,
    frame: IAutoMovieRigidTransform,
    sample?: AutoMovieEngineRigidCarrierSample.IRead,
  ) => IHumanRideHandsMaterialGrip {
    const { id, rest, affordance } = source;
    const partAt:
      | ReturnType<NonNullable<typeof support.prop.point>>
      | undefined = support.prop.point?.(id);
    const radius: number | undefined =
      affordance?.aperture === undefined ? undefined : affordance.aperture / 2;
    const materialHandle: boolean = fixedSeat &&
      affordance?.kind === "handle" &&
      affordance.rides !== undefined &&
      affordance.symmetry === "round" &&
      radius !== undefined;
    return (
      film: number,
      frame: IAutoMovieRigidTransform,
      sample?: AutoMovieEngineRigidCarrierSample.IRead,
    ): IHumanRideHandsMaterialGrip => {
      const placed: IAutoMovieTransform | undefined = sample?.point(id);
      const part: IAutoMovieMotionHumanProp.IPlacedPoint | undefined =
      placed === undefined
        ? partAt?.(film, support.state?.(film) ?? {})
        : {
            point: placed.translation,
            rotation: placed.rotation,
            normal: AutoMovieEngineQuaternion.rotateVector(placed.rotation, {
              x: 0,
              y: 1,
              z: 0,
            }),
          };
      const handle: IAutoMovieQuaternion | undefined =
      part?.rotation ??
      (affordance === undefined
        ? undefined
        : AutoMovieEngineQuaternion.multiply(
            frame.rotation,
            affordance.frame.rotation,
          ));
      const material: boolean = materialHandle && part?.rotation !== undefined;
      return {
      ...(material ? { palmDepth: source.palmDepth } : {}),
      ...(source.reinPalm === undefined ? {} : { reinPalm: source.reinPalm }),
      point:
        part?.point ??
        AutoMovieEngineVector3.add(
          frame.position,
          AutoMovieEngineQuaternion.rotateVector(frame.rotation, rest.point),
        ),
      normal:
        part?.normal ??
        AutoMovieEngineQuaternion.rotateVector(frame.rotation, rest.normal),

      // The grip's own radius, half the width across it the object states.
      ...(radius === undefined ? {} : { radius }),
      ...(handle === undefined
        ? {}
        : {
            axis: AutoMovieEngineQuaternion.rotateVector(handle, {
              x: 1,
              y: 0,
              z: 0,
            }),
          }),
    };
    };
  }

  // The seat's own reader, where the support publishes its contacts' frames.
  const seatAt: ReturnType<NonNullable<typeof support.prop.point>> | undefined =
    seat === undefined ? undefined : support.prop.point?.(seat.id);

  // The lean for what the hands hold at a second: carried back into the frame the rider sat down in, where the circles of `reach` were read.
  type WristPoints = Partial<Record<AutoMovieHumanSide, IAutoMovieVector3>>;
  function entryRotation(frame: IAutoMovieRigidTransform): IAutoMovieQuaternion {
    return AutoMovieEngineQuaternion.multiply(
      origin.rotation,
      AutoMovieEngineQuaternion.inverse(frame.rotation),
    );
  }
  function wristPoints(
    grips: Grips,
    frame: IAutoMovieRigidTransform,
    back: IAutoMovieQuaternion = entryRotation(frame),
  ): WristPoints {
    const points: Partial<Record<AutoMovieHumanSide, IAutoMovieVector3>> = {};
    for (const side of holding) {
      const grip: IHumanRideHandsMaterialGrip | undefined = grips[side];
      if (grip === undefined) continue;
      const point: IAutoMovieVector3 = AutoMovieEngineVector3.add(
        origin.position,
        AutoMovieEngineQuaternion.rotateVector(
          back,
          AutoMovieEngineVector3.subtract(grip.point, frame.position),
        ),
      );
      points[side] =
        fixedSeat || grip.reinPalm !== undefined
          ? wrist(riding, {
              ...grip,
              point,
              normal: AutoMovieEngineQuaternion.rotateVector(back, grip.normal),
              axis:
                grip.axis === undefined
                  ? undefined
                  : AutoMovieEngineQuaternion.rotateVector(back, grip.axis),
            }).point
          : point;
    }
    return points;
  }

  function checkWristPoints(
    points: WristPoints,
    frame: IAutoMovieRigidTransform,
    back: IAutoMovieQuaternion,
    heldAt: number,
  ): IAutoMovieResult<null, IAutoMovieMotionError, null> {
    if (check === undefined || points.left === undefined || points.right === undefined)
      return { success: true, value: null };
    return check(
      points.left,
      points.right,
      heldAt,
      seatAt === undefined
        ? undefined
        : (): IAutoMovieRigidTransform | undefined => {
            const current: IAutoMovieMotionHumanProp.IPlacedPoint | undefined =
              seatAt(heldAt, support.state?.(heldAt) ?? {});
            if (current?.rotation === undefined) return undefined;
            return {
              position: AutoMovieEngineVector3.add(
                origin.position,
                AutoMovieEngineQuaternion.rotateVector(
                  back,
                  AutoMovieEngineVector3.subtract(current.point, frame.position),
                ),
              ),
              rotation: AutoMovieEngineQuaternion.multiply(back, current.rotation),
            };
          },
      (point: IAutoMovieVector3): IAutoMovieVector3 => AutoMovieEngineVector3.add(
        frame.position,
        AutoMovieEngineQuaternion.rotateVector(
          AutoMovieEngineQuaternion.inverse(back),
          AutoMovieEngineVector3.subtract(point, origin.position),
        ),
      ),
    );
  }

  let pelvicReach:
    | ((
        points: Partial<Record<AutoMovieHumanSide, IAutoMovieVector3>>,
      ) => number)
    | undefined;
  function leaned(
    grips: Grips,
    frame: IAutoMovieRigidTransform,
    taken: number,
  ): IAutoMovieMotionHumanPosture {
    if (holding.length === 0) return riding;
    const points: WristPoints = wristPoints(grips, frame);
    if (taken === 0) return riding;
    const primary: number = reach(points);
    if (fixedSeat || primary < HUMAN_MOUNT_RIDER_LEAN)
      return bow(primary * taken);
    if (pelvicReach === undefined) {
      const bent: IAutoMovieMotionHumanPosture = addHumanSpineFlexion(
        riding,
        HUMAN_MOUNT_RIDER_LEAN,
      );
      pelvicReach = prepareHumanMountReachReach(context.body, PELVIC_LEAN)(
        bent,
        holding,
        (degrees: number): IAutoMovieMotionHumanPosture =>
          pitchAboutSeat(bent, degrees),
      );
    }
    const extra: number = pelvicReach(points);
    const flexed: IAutoMovieMotionHumanPosture = bow(primary * taken);
    return extra === 0 ? flexed : pitchAboutSeat(flexed, extra * taken);
  }

  // Each grip keeps the side the fingers closed over when taken. A
  // world-forward sign test at every stroke could flip the hand on an oar.
  const gripReaders = held.map(({ left, handle }) => ({
    left,
    at: prepareGripAt(handle),
  }));
  const prepareGripsAt = (
    across: IAcross,
    crossed: ICrossed,
  ): ((
    film: number,
    frame: IAutoMovieRigidTransform,
    sample?: AutoMovieEngineRigidCarrierSample.IRead,
  ) => Grips) => {
    const readers: IReader[] = gripReaders.map(
      ({ left, at }): IReader => ({
        left,
        at,
        across: left ? across.left : across.right,
        cross: left ? crossed.left : crossed.right,
      }),
    );
    return (
      film: number,
      frame: IAutoMovieRigidTransform,
      sample?: AutoMovieEngineRigidCarrierSample.IRead,
    ): Grips => {
      const grips: Grips = {};
      for (const reader of readers) {
        const grip: IHumanRideHandsMaterialGrip = reader.at(
          film,
          frame,
          sample,
        );
        const handed: IHumanRideHandsMaterialGrip =
          reader.across === undefined && reader.cross === undefined
            ? grip
            : { ...grip, across: reader.across, cross: reader.cross };
        if (reader.left) grips.left = handed;
        else grips.right = handed;
      }
      return grips;
    };
  };

  // Each holding hand's fingers are closed once on the support's own colliders where it stands when the ride begins (`closeRideHandGrips`).

  const begun: Grips = prepareGripsAt({}, {})(context.offset, origin);
  const across: IAcross = sideRideGrips(begun, riding);
  for (const { left } of held) {
    const handed: IAutoMovieMotionHumanMountRider.IHoldGrip["across"] = left
      ? across.left
      : across.right;
    if (handed === undefined) continue;
    if (left) begun.left = { ...begun.left!, across: handed };
    else begun.right = { ...begun.right!, across: handed };
  }
  // The angle each rein crosses its palm at, chosen once where the hold begins (`crossRideReinGrip`), kept for every second after.
  // The lean the reins are crossed on, read where the hold begins.
  const reaching: IAutoMovieMotionHumanPosture | undefined = held.some(
    ({ left, handle }: IHeld): boolean =>
      handle.reinPalm !== undefined &&
      (left ? begun.left : begun.right)?.axis !== undefined,
  )
    ? leaned(begun, origin, 1)
    : undefined;
  let shownLeft: boolean = false;
  let shownRight: boolean = false;
  if (shown !== undefined)
    for (const side of shown.holding)
      if (side === "left") shownLeft = true;
      else shownRight = true;
  let leftCross: number | undefined;
  let rightCross: number | undefined;
  for (const { side, left, handle } of held) {
    const grip: IHumanRideHandsMaterialGrip | undefined = left
      ? begun.left
      : begun.right;
    if (
      handle.reinPalm === undefined ||
      grip?.axis === undefined ||
      reaching === undefined
    )
      continue;
    const crossed: ReturnType<typeof crossRideReinGrip> = crossRideReinGrip(
      context.body,
      side,
      reaching,
      grip,
      handle.reinPalm.frame,
      context.offset,
      (left ? shownLeft : shownRight) ? shown : undefined,
    );
    if (!crossed.success)
      return { ...crossed, warnings: [...warnings, ...(crossed.warnings ?? [])] };
    warnings.push(...(crossed.warnings ?? []));
    const cross: number = crossed.value;
    if (left) {
      leftCross = cross;
      begun.left = { ...grip, cross };
    } else {
      rightCross = cross;
      begun.right = { ...grip, cross };
    }
  }
  const gripsAt = prepareGripsAt(across, {
    left: leftCross,
    right: rightCross,
  });
  let working: ReturnType<typeof prepareFixedSeatGripPosture>;
  let alternatives: ReturnType<ReturnType<typeof prepareFixedSeatWorkingPostures>>;
  if (
    check !== undefined &&
    seat !== undefined &&
    context.params.duration >= take
  ) {
    const heldAt: number = context.offset + take;
    const end: number = context.offset + context.params.duration;
    const heldFrame: IAutoMovieRigidTransform = support.frame(heldAt);
    const back: IAutoMovieQuaternion = entryRotation(heldFrame);
    const points: WristPoints = wristPoints(
      gripsAt(heldAt, heldFrame, playback?.sample(heldAt)), heldFrame, back,
    );
    const entryCheck: ReturnType<typeof checkWristPoints> = checkWristPoints(points, heldFrame, back, heldAt);
    if (!entryCheck.success)
      return { ...entryCheck, warnings: [...warnings, ...(entryCheck.warnings ?? [])] };
    if (playback !== undefined || !support.restsThrough?.(end)) {
      const seconds: readonly number[] = AutoMovieEngineMotionSampling.prepareWindowSampleTimes(heldAt, end, 60);
      for (const film of seconds.slice(1)) {
        const frame: IAutoMovieRigidTransform = support.frame(film);
        const back: IAutoMovieQuaternion = entryRotation(frame);
        const grips: Grips = gripsAt(film, frame, playback?.sample(film));
        const points: WristPoints = wristPoints(grips, frame, back);
        const result: ReturnType<typeof checkWristPoints> = checkWristPoints(points, frame, back, film);
        if (!result.success)
          return { ...result, warnings: [...warnings, ...(result.warnings ?? [])] };
      }
    }
    const seatFrame: IAutoMovieRigidTransform = {
      position: AutoMovieEngineVector3.add(
        origin.position,
        AutoMovieEngineQuaternion.rotateVector(
          origin.rotation,
          seat.frame.translation,
        ),
      ),
      rotation: AutoMovieEngineQuaternion.multiply(
        origin.rotation,
        seat.frame.rotation,
      ),
    };
    working = prepareFixedSeatGripPosture(
      context.body,
      riding,
      bearing,
      seatFrame,
      reach(points),
      points,
    );
    const design: typeof working = working;
    if (
      design !== undefined &&
      points.left &&
      points.right &&
      !context.params.feet
    ) {
      const wrists: Record<AutoMovieHumanSide, IAutoMovieVector3> = {
        left: points.left,
        right: points.right,
      };
      const shifted: number = reach({
        left: AutoMovieEngineVector3.subtract(wrists.left, design.shift),
        right: AutoMovieEngineVector3.subtract(wrists.right, design.shift),
      });
      alternatives = prepareFixedSeatWorkingPostures(context.body)(
        (degree: number): IAutoMovieMotionHumanPosture => {
          const base: IAutoMovieMotionHumanPosture = bow(degree);
          return {
            ...base,
            root: AutoMovieEngineVector3.add(base.root, design.shift),
            joints: { ...base.joints, ...design.joints(degree, 1, wrists) },
          };
        },
        origin,
        shifted,
        wrists,
      );
    }
  }
  const worked: NonNullable<typeof working> | undefined = working;
  const posture: (
    grips: Grips,
    frame: IAutoMovieRigidTransform,
    taken: number,
  ) => IAutoMovieMotionHumanPosture =
    worked === undefined
      ? (
          grips: Grips,
          frame: IAutoMovieRigidTransform,
          taken: number,
        ): IAutoMovieMotionHumanPosture => leaned(grips, frame, taken)
      : (
          grips: Grips,
          frame: IAutoMovieRigidTransform,
          taken: number,
        ): IAutoMovieMotionHumanPosture => {
          const points: WristPoints = wristPoints(grips, frame);
          if (points.left === undefined || points.right === undefined)
            return bow(reach(points) * taken);
          const shift: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
            worked.shift,
            taken,
          );
          const degrees: number =
            reach({
              left: AutoMovieEngineVector3.subtract(points.left, shift),
              right: AutoMovieEngineVector3.subtract(points.right, shift),
            }) * taken;
          const at: IAutoMovieMotionHumanPosture = bow(degrees);
          return {
            ...at,
            root: AutoMovieEngineVector3.add(at.root, shift),
            joints: { ...at.joints, ...worked.joints(degrees, taken, points) },
          };
        };
  const ids: Partial<Record<AutoMovieHumanSide, string>> = {};
  const declared: Partial<Record<AutoMovieHumanSide, IAutoMovieAffordance>> =
    {};
  for (const { left, handle } of held) {
    if (left) ids.left = handle.id;
    else ids.right = handle.id;
    if (handle.affordance === undefined) continue;
    if (left) declared.left = handle.affordance;
    else declared.right = handle.affordance;
  }
  const closed: ReturnType<typeof closeRideHandGrips> = closeRideHandGrips(
    context.body,
    on,
    support,
    leaned(begun, origin, 1),
    begun,
    ids,
    declared,
    origin,
    context.offset,
  );
  warnings.push(...(closed.warnings ?? []));
  if (!closed.success) return { ...closed, warnings };
  return {
    success: true,
    value: {
      posture,
      gripsAt,
      closures: closed.value,
      ...(alternatives === undefined ? {} : { alternatives }),
    },
    ...(warnings.length === 0 ? {} : { warnings }),
  };
}

export type { IHumanRideHandsMaterialGrip } from "./IHumanRideHandsMaterialGrip";
