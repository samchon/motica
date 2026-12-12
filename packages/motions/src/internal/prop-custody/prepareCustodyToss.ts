import { readHumanPropBinding } from "../human-performance-reading/readHumanPropBinding";
import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCustody,
  IAutoMovieMotionHumanCustodyAimVelocity,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanProp,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanReach } from "../../authoring/AutoMovieMotionHumanReach";
import { portableHumanPropSphere } from "../prop-contact/portableHumanPropSphere";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { prepareHumanBeneathObservation } from "../reference-frames/prepareHumanBeneathObservation";
import { prepareHumanPostureLinkFrame } from "../reference-frames/prepareHumanPostureLinkFrame";
import { readHumanPostureRootFrame } from "../reference-frames/readHumanPostureRootFrame";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Admit a one-handed ball toss and fit its stroke on the authored clock. */
export function prepareCustodyToss<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanCustody.IToss<Instant>,
): IAutoMovieResult<IPreparedToss, IAutoMovieMotionError, null> {
  const { aim, phases, point, prop } = props;
  const style: string = props.style ?? "overhand";
  if (style !== "underhand")
    return refuseHumanMotion({
      kind: "parameter",
      axis: "style",
      value: style,
      feasible: { kind: "alternatives", values: ["underhand"] },
      reason: `style has no "${style}"`,
      fix: "set style to one of underhand",
    }, context.offset);
  if (aim.type !== "velocity")
    return refuseHumanMotion({
      kind: "parameter",
      axis: "aim",
      value: aim.type,
      feasible: { kind: "alternatives", values: ["velocity"] },
      reason: "the underhand stroke needs the velocity at its release key",
      fix: "author the ball's release velocity in world metres per second",
    }, context.offset);
  if (point?.type !== "world")
    return refuseHumanMotion({
      kind: "parameter",
      axis: "point",
      value: point,
      reason: "the release key needs a fixed world frame for the ball's origin",
      fix: "supply a world frame as point",
    }, context.offset);
  const [side] = props.sides;
  if (side === undefined || props.sides.length !== 1)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "sides",
      value: props.sides,
      feasible: { kind: "alternatives", values: ["left alone", "right alone"] },
      reason: "the underhand stroke uses one arm",
      fix: "name the single hand holding the ball",
    }, context.offset);
  const other: AutoMovieHumanSide = side === "left" ? "right" : "left";
  if (context.entry.holds[side] !== prop || context.entry.holds[other] === prop)
    return refuseHumanMotion({
      kind: "affordance",
      axis: "prop",
      value: prop,
      reason: `the ball must enter solely in the ${side} hand`,
      fix: `stage ${prop} in the ${side} hand before the toss`,
    }, context.offset);
  const bound: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, prop);
  if (!bound.success) return bound;
  const ball: IAutoMovieMotionHumanProp = bound.value.prop;
  if (
    portableHumanPropSphere(ball) === undefined ||
    ball.soft !== undefined ||
    ball.hasArticulations === true ||
    (ball.tracks?.length ?? 0) > 0 ||
    (ball.tethers?.length ?? 0) > 0
  )
    return refuseHumanMotion({
      kind: "affordance",
      axis: "prop",
      value: prop,
      reason: "the underhand toss carries a rigid portable ball with one sphere collider",
      fix: "stage an untethered spherical sports ball with a one-handed grip",
    }, context.offset);
  const start: number = phases.time(props.start);
  const release: number = phases.time(props.time);
  const end: number = phases.time(props.end);
  if (!(0 <= start && start < release && release < end && end <= phases.end))
    return refuseHumanMotion({
      kind: "parameter",
      axis: "time",
      value: release,
      reason: `the toss needs start, release and recovery in order on the action clock (${start}, ${release}, ${end} s)`,
      fix: "place start before time and end after time within the phases",
    }, context.offset + release);
  const available: number = Math.min(release - start, end - release);
  const swing: number =
    props.back === undefined
      ? available / 2
      : release - phases.time(props.back);
  const timed: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("back", swing, {
    kind: "range", minimum: 0, maximum: available, unit: "s", open: "both",
  });
  if (!timed.success) return timed;

  const beneath: ReturnType<typeof prepareHumanBeneathObservation> = prepareHumanBeneathObservation(context);
  const released: ReturnType<typeof beneath> = beneath(release);
  if (!released.success) return withContactWarnings(released, timed);
  const atRelease: IAutoMovieMotionHumanPosture = released.value;
  const forward: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    readHumanPostureRootFrame(atRelease).rotation,
    { x: 0, y: 0, z: 1 },
  );
  const velocity: IAutoMovieVector3 = aim.velocity;
  if (velocity.y <= 0 || velocity.x * forward.x + velocity.z * forward.z <= 0)
    return withContactWarnings(refuseHumanMotion({
      kind: "parameter",
      axis: "aim.velocity",
      value: velocity,
      reason: "the underhand swing travels forward and up",
      fix: "give the release velocity positive upward and forward components",
    }, context.offset + release), timed, released);

  // Reach.strike with impact 1 centers its minimum-jerk unit on release.
  // The peak speed is 1.875 times the half-stroke distance over its duration.
  const speed: number = AutoMovieEngineVector3.length(velocity);
  const follow: number = (speed * swing) / 1.875;
  const shoulder: (posture: IAutoMovieMotionHumanPosture) => IAutoMovieRigidTransform =
    prepareHumanPostureLinkFrame(context.body, `${side}UpperArm`);
  const frame: IAutoMovieRigidTransform = point.transform;
  const followed: ReturnType<typeof beneath> = beneath(release + swing);
  if (!followed.success) return withContactWarnings(followed, timed, released);
  const limit: number = Math.min(
    shoulder(atRelease).position.y,
    shoulder(followed.value).position.y,
  );
  const high: number = frame.position.y + (velocity.y * swing) / 1.875;
  if (high >= limit)
    return withContactWarnings(refuseHumanMotion({
      kind: "reach",
      axis: "point",
      value: high,
      feasible: { kind: "range", minimum: null, maximum: limit, unit: "m", open: "maximum" },
      reason: `the swing would rise to ${high} m at a shoulder-level bound of ${limit} m`,
      fix: "lower the release frame or shorten the swing",
    }, context.offset + release), timed, released, followed);
  const stroke: ReturnType<typeof AutoMovieMotionHumanReach.strike<Instant>> = AutoMovieMotionHumanReach.strike(
    context,
    {
      phases,
      side,
      limb: `${side}Arm`,
      goal: { effector: { type: "held", prop }, target: point },
      drive: { type: "speed", speed },
      impact: 1,
      through: AutoMovieEngineQuaternion.rotateVector(
        AutoMovieEngineQuaternion.inverse(frame.rotation),
        AutoMovieEngineVector3.scale(velocity, 1 / speed),
      ),
      follow,
      start: props.start,
      time: props.time,
      end: props.end,
    },
  );
  if (!stroke.success) return withContactWarnings(stroke, timed, released, followed);
  return withContactWarnings({ ...stroke, value: { arm: stroke.value, side, aim, point: frame.position, release, end } }, timed, released, followed);
}

interface IPreparedToss {
  arm: IAutoMovieMotionHumanPreparedPart;
  side: AutoMovieHumanSide;
  aim: IAutoMovieMotionHumanCustodyAimVelocity;
  point: IAutoMovieVector3;
  release: number;
  end: number;
}
