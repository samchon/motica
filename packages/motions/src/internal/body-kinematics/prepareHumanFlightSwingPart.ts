import {
  AutoMovieEngineAir,
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineGravity,
  AutoMovieEngineMath,
  AutoMovieEngineMotionSampling,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanFlight,
  IAutoMovieMotionHumanFoot,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { HUMAN_CHANNEL_ORDER } from "../action-channels/HUMAN_CHANNEL_ORDER";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import type { IHumanSwingFlight as IPrepareHumanFlightSwingHumanSwingFlight } from "../airborne-motion/prepare-human-flight-swing/IHumanSwingFlight";
import type { ISwingPrefix } from "../airborne-motion/prepare-human-flight-swing/ISwingPrefix";
import { prepare as prepareHumanFlightSwingPrepare } from "../airborne-motion/prepare-human-flight-swing/prepare";
import { exerciseKeyShown } from "../exercise-keys/exerciseKeyShown";
import { prepareHumanLegGoal } from "../limb-chain-placement/prepareHumanLegGoal";
import { prepareHumanShapeBlend } from "../pose-shape-blend/prepareHumanShapeBlend";
import { prepareReadPreparedScalar } from "../prepared-track-sampling/prepareReadPreparedScalar";
import { prepareHumanCurve } from "../prepared-tracks/prepareHumanCurve";
import { UP } from "../reference-frames/UP";
import { humanPostureHeading } from "./humanPostureHeading";
import { humanPostureHeadingAngles } from "./humanPostureHeadingAngles";
import type {
  ISwingAngle,
} from "./prepare-human-flight-swing-part/ISwingAngle";
import {
  prepareSwingAngle,
} from "./prepare-human-flight-swing-part/prepareSwingAngle";
import {
  prepareAssembleHumanPosture,
} from "./prepareAssembleHumanPosture";
import { preparePoseBones } from "./preparePoseBones";
import { prepareResolveHumanPosture } from "./prepareResolveHumanPosture";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { readHumanFrameProp } from "../reference-frames/readHumanFrameProp";

/** Prepare a virtual pivoted rope, the attached performer and the landing. */
export function prepareHumanFlightSwingPart<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanFlight.ISwing<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, IAutoMovieMotionHumanPreparedPart | null> {
  const { body }: IAutoMovieMotionHumanActionContext = context;
  const { phases, rope }: IAutoMovieMotionHumanFlight.ISwing<Instant> = props;
  const start: number = phases.time(props.start);
  const release: number = phases.time(props.release);
  const end: number = phases.time(props.end);
  const measured = prepareHumanFlightSwingPrepare(
    context,
    props,
    start,
  );
  if (!measured.success) return withPrefix(measured, measured.value);
  const swing = measured.value;
  const touchdown: number = start + swing.timing.touchdown;
  const earliest: number = start + swing.timing.duration;
  const expectedRelease: number = start + swing.timing.release;
  const roundoff: number = 16 * Number.EPSILON * Math.max(1, end, earliest);
  if (Math.abs(release - expectedRelease) > roundoff) {
    const refused = refuseHumanMotion({
      kind: "parameter",
      axis: "release",
      value: release,
      feasible: { kind: "range", minimum: expectedRelease, maximum: expectedRelease, unit: "s" },
      reason: "the release must use the measured pendulum second",
      fix: "use the release second from swung",
    }, context.offset + release, swing.releasePosition);
    return withPrefix(refused, { ...swing, through: swing.timing.release });
  }
  if (end + roundoff < earliest) {
    const refused = admitHumanNumericRange("end", end, { kind: "range", minimum: earliest, maximum: null, unit: "s" });
    if (!refused.success) return withPrefix(refused, { ...swing, through: swing.timing.release });
  }

  const landing = landingSupport();
  if (!landing.success) return withPrefix(landing, { ...swing, through: swing.timing.release });
  const support = landing.value;
  const anchor = admitRope(swing);
  if (!anchor.success) return withContactWarnings(anchor, measured, landing);
  const ropeFrame = anchor.value;
  const axis: IAutoMovieVector3 = {
    x: -swing.direction.z,
    y: 0,
    z: swing.direction.x,
  };
  const prepared: ISwingAngle = prepareSwingAngle(
    swing,
    axis,
    ropeFrame.rotation,
    start,
    release,
    body.measure.stature,
  );
  const angle: (time: number) => number = prepareReadPreparedScalar(
    prepared.angle,
  );
  const turn: (degrees: number) => IAutoMovieQuaternion =
    AutoMovieEngineQuaternion.prepareAxisAngle(axis);
  const q0: IAutoMovieQuaternion = humanPostureHeading(swing.entry);
  const arm: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
    swing.entry.root,
    swing.anchor,
  );
  const atRelease: IAutoMovieQuaternion = turn(
    AutoMovieEngineMath.degrees(angle(release)),
  );
  const toStand: (share: number) => IAutoMovieQuaternion =
    AutoMovieEngineQuaternion.prepareSlerp(
      AutoMovieEngineQuaternion.multiply(atRelease, q0),
      humanPostureHeading(swing.standing),
    );
  const localHip: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    AutoMovieEngineQuaternion.inverse(q0),
    AutoMovieEngineVector3.subtract(swing.hips, swing.entry.root),
  );
  const air: ReturnType<typeof AutoMovieEngineAir.prepareProjectile> =
    AutoMovieEngineAir.prepareProjectile({
      origin: swing.releasePosition,
      velocity: swing.releaseVelocity,
      gravity: { x: 0, y: -AutoMovieEngineGravity.STANDARD, z: 0 },
    });
  const flight: number = touchdown - release;
  const arrival: ReturnType<typeof air> = air(flight);
  const delta: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
    arrival.position,
    swing.standingHips,
  );
  const root: IAutoMovieVector3 = AutoMovieEngineVector3.add(
    swing.standing.root,
    delta,
  );
  const legs: IAutoMovieMotionHumanPosture["limbs"] = swing.standing.limbs;
  const left: ReturnType<typeof prepareHumanLegGoal> = prepareFoot("left");
  const right: ReturnType<typeof prepareHumanLegGoal> = prepareFoot("right");
  const standingJoints: IAutoMovieMotionHumanPosture["joints"] = exerciseKeyShown(
    prepareResolveHumanPosture(body)(swing.standing).pose,
  ).joints;
  const jointBlend: ReturnType<typeof prepareHumanShapeBlend> =
    prepareHumanShapeBlend(swing.entry.joints, standingJoints);
  const { share }: AutoMovieEngineMotionSampling.IMinimumJerk =
    AutoMovieEngineMotionSampling.prepareMinimumJerk();
  // The existing swing's reserved landing interval first eases the root
  // down at the incoming vertical rate, then returns it to the standing key.
  const compress: number = (earliest - touchdown) / 2;
  const lowest: number = touchdown + compress;
  const sink: number = (-arrival.velocity.y * compress) / 3;
  const returned: number = 1 / (end - lowest);
  const name: string = `flightSwing:${start}:${end}`;

  const value = prepareHumanPart({
    tracks: [
      {
        type: "posture", name, slot: 0, start, end, over: true,
        channels: HUMAN_CHANNEL_ORDER, driven: HUMAN_CHANNEL_ORDER, read,
      },
      { type: "goals", of: name, slot: 0, start: touchdown, end },
      {
        type: "prop", prop: rope.entity!, start, end: release,
        position: prepareHumanCurve({
          type: "vector",
          keys: [{ type: "stop", time: start, value: ropeFrame.position }],
        }),
        rotation: prepared.rotation,
      },
    ],
    events: [
      { name: "takeoff", time: start },
      { name: "release", time: release },
      { name: "touchdown", time: touchdown },
    ],
    contacts: [
      ...(["leftHand", "rightHand"] as const).map(
        (part): IAutoMovieMotionHumanContactWindow => ({
          part,
          kind: "grip",
          region: part === "leftHand" ? "palmLeft" : "palmRight",
          start: start / phases.end,
          end: release / phases.end,
          support: { kind: "prop", subject: rope.entity!, point: rope.site, carries: false },
        }),
      ),
      ...(["leftFoot", "rightFoot"] as const).map(
        (part): IAutoMovieMotionHumanContactWindow => ({
          part, kind: "plant", start: touchdown / phases.end, end: end / phases.end, support,
        }),
      ),
    ],
    ends: { kind: "standing" },
    flights: 1,
  });
  return withContactWarnings({ success: true, value }, measured, landing, anchor);

  function withPrefix(
    refused: IAutoMovieResult.IFailure<unknown, IAutoMovieMotionError>,
    motion: ISwingPrefix | null,
  ): IAutoMovieResult.IFailure<IAutoMovieMotionHumanPreparedPart | null, IAutoMovieMotionError> {
    const cause: typeof refused = measured.success ? withContactWarnings(refused, measured) : refused;
    if (motion === null) return { ...cause, value: null };
    const through = Math.min(end, start + motion.through);
    if (!(through > start)) return { ...cause, value: null };
    const admitted = admitRope(motion);
    const warnings: IAutoMovieMotionError[] = [...(cause.warnings ?? []), ...(admitted.warnings ?? [])];
    const result: typeof refused = warnings.length === 0 ? cause : { ...cause, warnings };
    if (!admitted.success) return {
      ...result, value: null, errors: [...refused.errors, ...admitted.errors],
    };
    const frame = admitted.value;
    const elapsed = through - start;
    const pivot = { x: -motion.direction.z, y: 0, z: motion.direction.x };
    const prepared = prepareSwingAngle({
      ...motion,
      timing: { release: elapsed },
      releasePosition: motion.trajectory.at(elapsed),
      releaseVelocity: motion.trajectory.velocity(elapsed),
    }, pivot, frame.rotation, start, through, body.measure.stature);
    const angleAt = prepareReadPreparedScalar(prepared.angle);
    const rotate = AutoMovieEngineQuaternion.prepareAxisAngle(pivot);
    const initial = humanPostureHeading(motion.entry);
    const arm = AutoMovieEngineVector3.subtract(motion.entry.root, motion.anchor);
    const value = prepareHumanPart({ tracks: [
      {
        type: "posture", name: `flightSwing:${start}:${through}`, slot: 0,
        start, end: through, over: true, channels: HUMAN_CHANNEL_ORDER, driven: HUMAN_CHANNEL_ORDER,
        read(time): IAutoMovieMotionHumanPosture {
          const turn = rotate(AutoMovieEngineMath.degrees(angleAt(time)));
          return {
            ...humanPostureHeadingAngles(AutoMovieEngineQuaternion.multiply(turn, initial)),
            root: AutoMovieEngineVector3.add(motion.anchor, AutoMovieEngineQuaternion.rotateVector(turn, arm)),
            joints: motion.entry.joints,
            limbs: {},
          };
        },
      },
      {
        type: "prop", prop: rope.entity!, start, end: through,
        position: prepareHumanCurve({ type: "vector", keys: [{ type: "stop", time: start, value: frame.position }] }),
        rotation: prepared.rotation,
      },
    ] });
    return { ...result, value };
  }

  function read(t: number): IAutoMovieMotionHumanPosture {
    if (t < release) {
      const q: IAutoMovieQuaternion = turn(
        AutoMovieEngineMath.degrees(angle(t)),
      );
      return {
        ...humanPostureHeadingAngles(AutoMovieEngineQuaternion.multiply(q, q0)),
        root: AutoMovieEngineVector3.add(
          swing.anchor,
          AutoMovieEngineQuaternion.rotateVector(q, arm),
        ),
        joints: swing.entry.joints,
        limbs: {},
      };
    }
    if (t < touchdown) {
      const elapsed: number = t - release;
      const weight: number = share(elapsed / flight);
      const q: IAutoMovieQuaternion = toStand(weight);
      return {
        ...humanPostureHeadingAngles(q),
        root: AutoMovieEngineVector3.subtract(
          air(elapsed).position,
          AutoMovieEngineQuaternion.rotateVector(q, localHip),
        ),
        joints: jointBlend(weight),
        limbs: {},
      };
    }
    const weight: number = t < lowest
      ? 1 - (1 - (t - touchdown) / compress) ** 3
      : 1 - share((t - lowest) * returned);
    const posture: IAutoMovieMotionHumanPosture = {
      ...swing.standing,
      root: { ...root, y: root.y - sink * weight },
      joints: standingJoints,
      limbs: {},
    };
    return {
      ...posture,
      limbs: { leftLeg: left(posture), rightLeg: right(posture) },
    };
  }

  function prepareFoot(side: "left" | "right"): ReturnType<typeof prepareHumanLegGoal> {
    const goal = legs[`${side}Leg`]!;
    const placement: IAutoMovieMotionHumanFoot.IPlacement = {
      ankle: AutoMovieEngineVector3.add(goal.point, delta),
      rotation: goal.rotation!,
    };
    return prepareHumanLegGoal(body, side, placement, true);
  }

  function landingSupport(): IAutoMovieResult<IAutoMovieMotionHumanContactWindow.ISupport, IAutoMovieMotionError, null> {
    const { landing }: IPrepareHumanFlightSwingHumanSwingFlight = swing;
    const up: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      landing.rotation,
      UP,
    );
    if (up.y >= Math.cos((AutoMovieEngineFilmTolerance.REFINEMENT_ANGLE * Math.PI) / 180)) {
      if (props.landing.type === "world") return { success: true, value: { kind: "ground", height: landing.position.y } };
      if (
        (props.landing.type === "root" || props.landing.type === "site") &&
        props.landing.entity !== undefined
      ) {
        const subject: string = props.landing.entity;
        const reader: IAutoMovieMotionHumanPropReader | undefined = readHumanFrameProp(context, subject);
        if (
          reader !== undefined && (reader.restsThrough?.(context.offset + end) === true ||
          (reader.prop.fixed === true &&
            reader.prop.motion === undefined &&
            reader.prop.soft === undefined &&
            reader.prop.mounted === undefined &&
            reader.prop.worn === undefined &&
            reader.prop.point === undefined &&
            reader.prop.tracks === undefined &&
            (reader.prop.articulate === undefined || reader.prop.hasArticulations === false)))
        )
          return { success: true, value: {
            kind: "prop",
            subject,
            ...(props.landing.type === "site" ? { point: props.landing.site } : {}),
          } };
      }
    }
    return refuseHumanMotion({
      kind: "reach",
      axis: "landing",
      value: props.landing,
      reason: "the landing must provide a fixed level support frame",
      fix: "use a world plane or a stationary prop root or site",
    }, context.offset + touchdown, landing.position);
  }

  function admitRope(swing: Pick<IPrepareHumanFlightSwingHumanSwingFlight, "entry" | "anchor">): IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, null> {
    if (rope.entity === undefined)
      return ropeRefusal("the rope must name a movable prop with a bar site");
    const reader: IAutoMovieMotionHumanPropReader | undefined = readHumanFrameProp(context, rope.entity);
    if (reader === undefined) return ropeRefusal("the rope is absent from the scene");
    const bar: IAutoMovieAffordance | undefined = reader.prop.affordances?.find(
      (item): boolean => item.id === rope.site && item.kind === "bar",
    );
    if (
      reader.prop.fixed || reader.prop.soft !== undefined ||
      reader.prop.motion !== undefined || reader.prop.held !== undefined ||
      reader.prop.worn !== undefined || reader.prop.mounted !== undefined ||
      bar?.length === undefined || bar.length <= 0
    ) return ropeRefusal("the rope needs an independently movable rigid bar site");
    const frame: IAutoMovieRigidTransform = reader.frame(
      context.offset + start,
    );
    if (AutoMovieEngineVector3.distance(frame.position, swing.anchor) > AutoMovieEngineFilmTolerance.REFINEMENT)
      return ropeRefusal("the virtual rope prop's origin must coincide with its pivot", frame.position);

    const centre: IAutoMovieVector3 = AutoMovieEngineVector3.add(
      frame.position,
      AutoMovieEngineQuaternion.rotateVector(
        frame.rotation,
        bar.frame.translation,
      ),
    );
    const along: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      AutoMovieEngineQuaternion.multiply(frame.rotation, bar.frame.rotation),
      { x: 1, y: 0, z: 0 },
    );
    const bones: IAutoMovieResolvedBones = preparePoseBones(body, ["leftHand", "rightHand"])(
      prepareAssembleHumanPosture(body)(swing.entry).pose,
    );
    for (const side of ["palmLeft", "palmRight"] as const) {
      const palm = body.surfaces.regions[side];
      const bone = bones[AutoMovieEngineBoneIndex[palm.bone]]!;
      const point: IAutoMovieVector3 = AutoMovieEngineVector3.add(
        bone.worldPosition,
        AutoMovieEngineQuaternion.rotateVector(bone.worldRotation, palm.point),
      );
      const offset: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
        point,
        centre,
      );
      const distance: number = AutoMovieEngineVector3.distance(
        offset,
        AutoMovieEngineVector3.scale(
          along,
          AutoMovieEngineMath.clamp(
            AutoMovieEngineVector3.dot(offset, along),
            -bar.length / 2,
            bar.length / 2,
          ),
        ),
      );
      if (distance > (bar.aperture ?? 0) / 2 + AutoMovieEngineFilmTolerance.SITE)
        return ropeRefusal("both displayed palms must meet the bar at take-off", point);
    }
    return { success: true, value: frame };
  }

  function ropeRefusal(reason: string, point?: IAutoMovieVector3): ReturnType<typeof refuseHumanMotion> {
    return refuseHumanMotion({
      kind: "reach",
      axis: "rope",
      value: rope,
      reason,
      fix: "stage both hands on a movable rope prop with its root at the anchor",
    }, context.offset + start, point);
  }
}
