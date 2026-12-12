import type {
  IAutoMovieMotionHumanPerformanceState,
  IAutoMovieMotionHumanPropFlight,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionPropHold,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import type { IHumanPerformanceState } from "../../performance-state/IHumanPerformanceState";
import { collectHumanGrips } from "../../prop-custody/collectHumanGrips";
import { prepareSelectHumanFlight } from "../../prop-custody/prepareSelectHumanFlight";
import type { IApproach as IHumanPropCatchHandsApproach } from "../../prop-interception/human-prop-catch-hands/IApproach";
import { prepareSweep } from "./prepareSweep";

/*
 * Props that fly: every launch an action publishes
 * (`IHumanActionPlan.launches`) turns its prop into the engine's flight
 * (`projectileAt`) from the launch until the next grip or launch takes custody.
 * Its contacts against people, props and the floor use the engine's one sweep
 * (`projectileFirstContact`). A staged grip records which launch it catches.
 *
 * A launched prop leaves from its displayed frame at the launch second (the
 * hand that held it lets go there) with the launch's velocity; a prop the
 * action sets on its way without holding it (a ball in a barrel) leaves from
 * the launch's point. Its rotation is kept, turned by the launch's attitude
 * when it gives one. A prop that names a `tip` point flies as a capsule from
 * its origin to its tip, so an arrow meets a body with its head; any other
 * flies as its origin's point, so a bottle meets the floor with its base.
 *
 * The flight carries the quadratic drag its model body declares
 * (`IAutoMovieBody.drag`), drag-free without it. What it meets is the one
 * sweep's (`HumanPropSweep`): every person but the launcher, the props that do
 * not fly and the floor. Flights do not meet each other, and a flying prop is
 * no collider. A spherical launch evaluates its physical centre and radius, and
 * projects that centre back to the original prop frame for display and capture.
 * An optional drag-free aim is solved from the displayed release.
 *
 * At its first contact the body's flight data decide what follows
 * (`HumanPropOutcome`): it sticks embedded, passes through, bounces or rolls
 * on; a prop whose data grant none stays where it struck, on the floor, riding
 * a struck prop or a struck person's bone. A bounce or a pass is swept again,
 * contact by contact, until the prop stays, rolls to rest or stops at a staged
 * grip or the end of the film. A flight still in the air at the film's end is
 * unended.
 */

/**
 * Read two frames of one approach, and any other on the same flight, without
 * resweeping it (`IAutoMovieMotionHumanPropReader.flightApproach`).
 * Parameter self: The performance.
 * Parameter state: The placed prop and its current flight selection.
 * Returns: Of the film second at interception and an earlier one on the same
 * launch, the approach, if one flight owns both seconds.
 */
export function prepareApproach(
  self: IHumanPerformanceState,
  state: IAutoMovieMotionHumanPerformanceState.IPropState,
): (
  t: number,
  before: number,
  reserved?: readonly IHumanPropCatchHandsApproach[],
) => ReturnType<NonNullable<IAutoMovieMotionHumanPropReader["flightApproach"]>> {
  const sweep: ReturnType<typeof prepareSweep> = prepareSweep(self, state);
  type Approach = ReturnType<NonNullable<IAutoMovieMotionHumanPropReader["flightApproach"]>>;
  return (
    t: number,
    before: number,
    reserved: readonly IHumanPropCatchHandsApproach[] = [],
  ): Approach => {
    if (reserved.length === 0 && state.activeFlight !== undefined)
      return { success: true, value: sample(state.activeFlight(t), t, before) };
    const swept: ReturnType<typeof sweep> = sweep(t, reserved);
    if (!swept.success) return { ...swept, value: null };
    const active: IAutoMovieMotionHumanPropFlight.IFlight | undefined =
      prepareSelectHumanFlight(swept.value)(t);
    const selected: IAutoMovieMotionHumanPropFlight.IFlight | undefined =
      active ?? (reserved.length === 0 ? undefined : incomingAt(swept.value, t, reserved));
    return { ...swept, value: sample(selected, t, before) };
  };

  function incomingAt(
    swept: readonly IAutoMovieMotionHumanPropFlight.IFlight[],
    t: number,
    reserved: readonly IHumanPropCatchHandsApproach[],
  ): IAutoMovieMotionHumanPropFlight.IFlight | undefined {
    // Final placement prepares a catch again with its provisional
    // holds already on the film. Those hands can read their own
    // incoming boundary even though the held state owns that instant.
    let incoming: IAutoMovieMotionHumanPropFlight.IFlight | undefined;
    for (let i: number = swept.length - 1; i >= 0; --i) {
      const candidate: IAutoMovieMotionHumanPropFlight.IFlight = swept[i]!;
      if (candidate.launch > t) continue;
      incoming = candidate;
      break;
    }
    if (
      incoming === undefined ||
      incoming.capturedAt !== t ||
      incoming.supersededAt !== t
    )
      return undefined;
    const grips: readonly IAutoMovieMotionHumanPerformanceState.IGrip[] =
      (state.grips ?? collectHumanGrips(self, state.prop.subject, state.prop)).filter(
        (grip: IAutoMovieMotionHumanPerformanceState.IGrip): boolean => grip.start === t && (grip.caught === undefined || grip.retained === true),
      );
    const receipt: IAutoMovieMotionPropHold.ICapture | undefined =
      grips[0]?.caught;
    return receipt?.launch === incoming.published &&
      grips.length === reserved.length &&
      reserved.every(({ subject, side, end }: IHumanPropCatchHandsApproach): boolean =>
        end === t &&
        grips.some(
          (grip: IAutoMovieMotionHumanPerformanceState.IGrip): boolean =>
            grip.subject === subject &&
            grip.side === side &&
            grip.caught === receipt,
        ),
      )
      ? incoming
      : undefined;
  }
  function sample(
    flight: IAutoMovieMotionHumanPropFlight.IFlight | undefined,
    t: number,
    before: number,
  ): IAutoMovieMotionHumanPropReader.IFlightApproach | undefined {
    if (flight === undefined || before < flight.launch || before > t)
      return undefined;
    const frame: IAutoMovieRigidTransform = flight.frame(t);
    return {
      launch: flight.published,
      sample: flight.frame,
      frame,
      before: before === t ? frame : flight.frame(before),
    };
  }
}
