import { AutoMovieEngineAir } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPerformanceState,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropFlight,
  IAutoMovieMotionHumanPropOutcome,
  IAutoMovieMotionPropLaunch,
  IAutoMovieProjectile,
  IAutoMovieProjectileContinue,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import type { IHumanPerformanceState } from "../../performance-state/IHumanPerformanceState";
import { drag as humanPropOutcomeDrag } from "../../prop-flight/human-prop-outcome/drag";
import { legs as humanPropOutcomeLegs } from "../../prop-flight/human-prop-outcome/legs";
import { prepareDecide as humanPropOutcomePrepareDecide } from "../../prop-flight/human-prop-outcome/prepareDecide";
import { prepareLaunchPropProjectile } from "../../prop-flight/prepareLaunchPropProjectile";
import type { IApproach as IHumanPropCatchHandsApproach } from "../../prop-interception/human-prop-catch-hands/IApproach";
import { forLaunch as humanPropCatchHandsForLaunch } from "../../prop-interception/human-prop-catch-hands/forLaunch";
import { prepareContactOf } from "../human-prop-flight-frame/prepareContactOf";
import { prepareSample as humanPropFlightFramePrepareSample } from "../human-prop-flight-frame/prepareSample";
import type { IHandback as IHumanPropSweepHandback } from "../human-prop-sweep/IHandback";
import type { IResult as IHumanPropSweepResult } from "../human-prop-sweep/IResult";
import { prepareSweep as humanPropSweepPrepareSweep } from "../human-prop-sweep/prepareSweep";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import { placeHumanRebound } from "../placeHumanRebound";
import { prepareHumanPerformanceProp } from "../prepareHumanPerformanceProp";
import type { Handover } from "./Handover";
import type { ILaunched } from "./ILaunched";

/**
 * Fly one launch to its first contact and on, by the outcome its body's data
 * give. The placed capture's hands over their fitted approach, and a catch
 * being planned's reserved hands, are left out of what it meets.
 */
export function fly(
  self: IHumanPerformanceState,
  prop: IAutoMovieMotionHumanProp,
  grips: readonly IAutoMovieMotionHumanPerformanceState.IGrip[],
  { time, source, launch }: ILaunched,
  next: ILaunched | undefined,
  filmEnd: number,
  reserved: readonly IHumanPropCatchHandsApproach[],
  handover: Handover,
): IAutoMovieResult<IAutoMovieMotionHumanPropFlight.IFlight, IAutoMovieMotionError, IAutoMovieMotionHumanPropFlight.IFlight | null> {
  // The prop leaves from where it is shown at the launch, when a grip
  // shows it there; a prop set on its way leaves from the launch's point.
  let held: boolean = false;
  let capture: number | undefined;
  let returning: number | undefined;
  const superseded: number | undefined = handover(time, next?.time);
  const rebound: IAutoMovieMotionPropLaunch.IRebound | undefined = launch.rebound;
  for (const grip of grips) {
    if (grip.start < time && grip.end >= time - 1e-6) held = true;
    if (grip.start <= time) continue;
    if (
      grip.start >= (next?.time ?? Infinity) ||
      grip.start > (superseded ?? Infinity)
    )
      break;
    if (grip.caught?.launch === launch) capture = grip.start;
    if (
      grip.rebound === launch && rebound !== undefined &&
      grip.subject === source.subject && grip.side === rebound.side &&
      Math.abs(grip.start - (source.offset + rebound.time)) <= 1e-9
    )
      returning = grip.start;
  }
  const shown: IAutoMovieRigidTransform = prepareHumanPerformanceProp(
    self,
    prop.subject,
  )(time);
  const start: IAutoMovieRigidTransform = {
    position: held ? shown.position : launch.point,
    rotation: launch.rotation ?? (held ? shown.rotation : prop.frame.rotation),
  };
  const drag: IAutoMovieProjectile.IDrag | undefined = humanPropOutcomeDrag(
    prop,
  );
  // If a cut removed the return, keep the original flight. The receiving
  // grip, when placed, supplies the same clock even to a bounded read.
  const bounce: ReturnType<typeof placeHumanRebound> | undefined =
    rebound === undefined || returning === undefined ||
    returning !== superseded || drag !== undefined
      ? undefined
      : placeHumanRebound(self, prop, launch, rebound, {
        subject: source.subject, from: time, to: returning, shown: start,
      });
  if (bounce?.success === false) return bounce;
  const launchReady: ReturnType<typeof prepareLaunchPropProjectile> = prepareLaunchPropProjectile(
    bounce === undefined ? launch : { ...launch, velocity: bounce.value },
    drag,
    time,
  );
  if (!launchReady.success) return withContactWarnings(launchReady, bounce);
  const launched: ReturnType<typeof launchReady.value> = launchReady.value(start.position, start.rotation);
  const warnings: IAutoMovieMotionError[] = [...(bounce?.warnings ?? []), ...(launchReady.warnings ?? []), ...(launched.warnings ?? [])];
  if (!launched.success) return { ...launched, ...notices() };
  const thrown: IAutoMovieProjectile = launched.value;
  const supersededAt: number | undefined =
    superseded !== undefined && superseded <= filmEnd ? superseded : undefined;
  const capturedAt: number | undefined =
    supersededAt === capture ? capture : undefined;
  const through: number = (supersededAt ?? filmEnd) - time;
  function prepareFlight(
    projectile: IAutoMovieProjectile,
  ): Omit<IAutoMovieMotionHumanPropFlight.IFlight, "frame"> {
    return {
      prop: prop.subject,
      launch: time,
      source,
      published: launch,
      projectile,
      at: AutoMovieEngineAir.prepareProjectile(projectile),
      end: Infinity,
    };
  }
  if (through <= 0) {
    const flight: ReturnType<typeof prepareFlight> = prepareFlight(thrown);
    return { success: true, value: drawable(flight), ...notices() };
  }

  // A later launch that ends this flight meets the prop by its own fit,
  // so the props its performer holds then are that launch's to meet.
  const handback: IHumanPropSweepHandback | undefined =
    next !== undefined && supersededAt === next.time
      ? {
          subject: next.source.subject,
          time: next.time,
          start: next.source.offset,
          hands: next.launch.touching ?? [],
        }
      : undefined;
  const friction: number | undefined = launch.sphere?.tangentialFriction;
  const outcomeProp: IAutoMovieMotionHumanProp =
    friction === undefined || prop.body === undefined
      ? prop
      : { ...prop, body: { ...prop.body, kineticFriction: friction } };
  const sweep: ReturnType<typeof humanPropSweepPrepareSweep> =
    humanPropSweepPrepareSweep(
      self,
      prop,
      source.subject,
      launch.sphere?.radius,
      [...humanPropCatchHandsForLaunch(launch, grips, capturedAt), ...reserved],
      handback,
    );
  const contactOf: ReturnType<typeof prepareContactOf> =
    prepareContactOf(self, launch.sphere);
  function meet(
    p: IAutoMovieProjectile,
    base: number,
    leave?: string,
    departing?: string,
  ): IHumanPropSweepResult {
    const result: IHumanPropSweepResult = sweep(
      time + base,
      p,
      through - base,
      leave,
      departing,
    );
    return supersededAt !== undefined &&
      result.meeting !== null &&
      base + result.meeting.hit.time >= through
      ? { ...result, meeting: null }
      : result;
  }
  function settle(
    m: IAutoMovieMotionHumanPropOutcome.IMeeting,
    p: IAutoMovieProjectile,
    base: number,
    outcome: IAutoMovieProjectileContinue.IOutcome | undefined,
  ): IAutoMovieMotionHumanPropFlight.IContact {
    return contactOf(m, p, time + base, outcome);
  }

  // A ball that starts resting on the floor and is kicked upward is
  // departing an existing support contact. Ask the engine to certify
  // clearance from that plane while retaining its later re-entry.
  const onFloor: boolean =
    (launch.sphere !== undefined || prop.points["tip"] === undefined) &&
    thrown.origin.y === (launch.sphere?.radius ?? 0);
  const { projectile, meeting: first }: IHumanPropSweepResult = meet(
    thrown,
    0,
    undefined,
    onFloor && thrown.velocity.y > 0 ? "ground" : undefined,
  );
  const flight: ReturnType<typeof prepareFlight> = prepareFlight(projectile);
  if (first === null)
    return { success: true, value: drawable(flight), ...notices() };
  const end: number = time + first.hit.time;
  const decided: ReturnType<ReturnType<typeof humanPropOutcomePrepareDecide>> =
    humanPropOutcomePrepareDecide(outcomeProp, launch.sphere?.radius)(first.struck, end);
  warnings.push(...(decided.warnings ?? []));
  if (!decided.success)
    return { ...decided, value: drawable({ ...flight, end }, false), ...notices() };
  const legs: ReturnType<typeof humanPropOutcomeLegs> = humanPropOutcomeLegs(
    {
      prop: outcomeProp,
      ...(launch.sphere === undefined
        ? {}
        : { sphereRadius: launch.sphere.radius }),
      projectile,
      meeting: first,
      firstOutcome: decided.value,
      launchTime: time,
      horizon: through,
      meet,
      settle,
    },
  );
  warnings.push(...(legs.warnings ?? []));
  const landed: Omit<IAutoMovieMotionHumanPropFlight.IFlight, "frame"> = {
    ...flight,
    end,
    contact: settle(first, projectile, 0, decided.value),
    ...(legs.value.length === 0 ? {} : { legs: legs.value }),
  };
  return { ...legs, value: drawable(landed, legs.success), ...notices() };

  function drawable(
    flight: Omit<IAutoMovieMotionHumanPropFlight.IFlight, "frame">,
    complete: boolean = true,
  ): IAutoMovieMotionHumanPropFlight.IFlight {
    // A refused contact ends the drawable prefix before the planned handover.
    const shown: typeof flight = {
      ...flight,
      ...(complete && supersededAt !== undefined ? { supersededAt } : {}),
      ...(complete && capturedAt !== undefined ? { capturedAt } : {}),
    };
    return { ...shown, frame: humanPropFlightFramePrepareSample(self, shown) };
  }

  function notices(): Pick<ReturnType<typeof fly>, "warnings"> {
    return warnings.length === 0 ? {} : { warnings };
  }
}
