import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { StaggerPendulum } from "../StaggerPendulum";
import { prepareStaggerAdmission } from "../prepareStaggerAdmission";
import { prepareStaggerCapture } from "../prepareStaggerCapture";
import { prepareStaggerClose } from "../prepareStaggerClose";
import { STAGGER_MAX_STEPS } from "../stagger-bounds/STAGGER_MAX_STEPS";
import { STAGGER_REACTION } from "../stagger-bounds/STAGGER_REACTION";
import type { IStaggerPendulumEntry } from "../stagger-pendulum-entry/IStaggerPendulumEntry";
import {
  prepareStaggerPendulumEntry,
} from "../stagger-pendulum-entry/prepareStaggerPendulumEntry";
import { prepareStaggerPendulum } from "../stagger-pendulum/prepareStaggerPendulum";
import type { IStaggerStepResult } from "../stagger-step/IStaggerStepResult";
import { prepareStaggerStep } from "../stagger-step/prepareStaggerStep";
import type { IStaggerRecovery } from "./IStaggerRecovery";
import type { IStaggerRecoveryState } from "./IStaggerRecoveryState";
import type { IStaggerRecoveryStep } from "./IStaggerRecoveryStep";

/**
 * Prepare the recovery from a push.
 *
 * The capture-point rule places the steps, a closing step follows, and the
 * centre of mass's trajectory runs over them. Admitted, each landing is the
 * aimed one where the legs hold it, else the other side of a crossing, else
 * shortened toward the stance foot to the farthest held point
 * (`staggerStep`). The admitted model so lands no nearer the extrapolated
 * centre of mass than the pendulum alone, and its capture is taken as implied
 * by the pendulum's: a push the pendulum alone refuses is refused without a
 * single admission.
 *
 * @param body The body.
 * @param entry The posture the push meets.
 * @param push The push's horizontal unit direction, world.
 * @param righting How long the centre of pressure takes to carry the
 *   extrapolated centre of mass to rest, seconds.
 * @param admitted Whether the legs admit each step, the close and the rest;
 *   the pendulum alone when false, an upper bound of the admitted capture.
 * @param fixed The entry's geometry (`staggerPendulumEntry.prepare`) of this
 *   same body and entry, shared by a search over speeds; read here when
 *   absent.
 * @returns The reader of the recovery by the centre of mass's speed after
 *   the blow, m/s: the recovery, or null when no order of `STEPS` steps
 *   catches, closes and settles it with every step admitted.
 */
export function prepareStaggerRecovery(
  body: IAutoMovieMotionHumanActionContext["body"],
  entry: IAutoMovieMotionHumanActionContext["entry"],
  push: IAutoMovieVector3,
  righting: number,
  admitted: boolean = true,
  fixed: IStaggerPendulumEntry = prepareStaggerPendulumEntry(body, entry),
): (speed: number) => IStaggerRecovery | null {
  const REACTION: typeof STAGGER_REACTION = STAGGER_REACTION;
  const STEPS: typeof STAGGER_MAX_STEPS = STAGGER_MAX_STEPS;

  // The prune: a push the pendulum alone refuses is refused unadmitted.
  const pruned: ((speed: number) => IStaggerRecovery | null) | undefined = admitted
    ? prepareStaggerRecovery(body, entry, push, righting, false, fixed)
    : undefined;
  const pendulum: StaggerPendulum = prepareStaggerPendulum(
    body,
    entry,
    push,
    fixed,
  );
  const { entered, root, forward, across }: StaggerPendulum = pendulum;

  // Koolen's N-step capture distance screens the push: one farther than
  // `STEPS` steps reach is a fall, and no order shorter than the fewest
  // steps that reach it is tried (`staggerCapture`).
  const capture: ReturnType<typeof prepareStaggerCapture> =
    prepareStaggerCapture(pendulum);

  // The order of the feet is chosen with the steps: every order of up to
  // `STEPS` steps is tried, the fewest steps first and, among as many, the
  // order that alternates from the preferred foot first, and the first that
  // catches the body is taken, so forward and backward recoveries alternate
  // their feet (Maki and McIlroy 1997). Pushed forward or backward, the
  // foot further along the push steps first, the rear foot for a push
  // backward. Pushed sideways (nearer the side than the heading), the leg
  // the push unloads steps first, crossing in front of or behind the
  // loaded one: 96% of stepping responses to lateral destabilisation swing
  // the unloaded leg, which lifts much sooner but swings a longer and more
  // complex path (Maki, McIlroy and Perry 1996, J Biomech 29:343); the
  // loaded leg's side-step is the other order of as many steps.
  function ankle(side: AutoMovieHumanSide): number {
    return (
      (entered[side].ankle.x - root.x) * push.x +
      (entered[side].ankle.z - root.z) * push.z
    );
  }
  const along: AutoMovieHumanSide =
    ankle("left") > ankle("right") ? "left" : "right";
  const sideways: boolean =
    Math.abs(AutoMovieEngineVector3.dot(push, across)) >
    Math.abs(AutoMovieEngineVector3.dot(push, forward));
  const first: AutoMovieHumanSide = sideways
    ? along === "left"
      ? "right"
      : "left"
    : along;
  function other(side: AutoMovieHumanSide): AutoMovieHumanSide {
    return side === "left" ? "right" : "left";
  }
  const orders: AutoMovieHumanSide[][] = [];
  for (let n: number = 1; n <= STEPS; n++)
    for (let code: number = 0; code < 1 << n; code++) {
      // Bit k set: step k repeats the foot before it rather than
      // alternating; step 0 set takes the other foot first.
      const order: AutoMovieHumanSide[] = [];
      let foot: AutoMovieHumanSide = (code & 1) === 0 ? first : other(first);
      for (let k: number = 0; k < n; k++) {
        if (k > 0 && (code & (1 << k)) === 0) foot = other(foot);
        order.push(foot);
      }
      orders.push(order);
    }

  // Admitted, each candidate step is read on the pendulum's trajectory so far.
  const admission: Record<
    "plain" | "crossed",
    ReturnType<typeof prepareStaggerAdmission>
  > | null = admitted
    ? {
        plain: prepareStaggerAdmission(body, entry, fixed.bend, false),
        crossed: prepareStaggerAdmission(body, entry, fixed.bend, true),
      }
    : null;
  const admit: Parameters<typeof prepareStaggerStep>[1] =
    admission === null
      ? undefined
      : (
          state: IStaggerRecoveryState,
          step: IStaggerRecoveryStep,
          instants: readonly number[],
          crossing: boolean,
        ): boolean =>
          admission[crossing ? "crossed" : "plain"]({
            ...pendulum.trajectories(state),
            centre: fixed.centre,
            steps: [...state.steps, step],
          })(instants);
  const take: ReturnType<typeof prepareStaggerStep> =
    prepareStaggerStep(pendulum, admit);
  const close: ReturnType<typeof prepareStaggerClose> = prepareStaggerClose(
    pendulum,
    righting,
  );
  const reaction: number = REACTION.seconds;
  return (speed: number): IStaggerRecovery | null => {
    if (pruned !== undefined && pruned(speed) === null) return null;
    const start: IStaggerRecoveryState = pendulum.start(speed);
    const fewest: number = capture.fewest(start);
    if (fewest > STEPS) return null;
    for (const order of orders) {
      if (order.length < fewest) continue;
      let state: IStaggerRecoveryState = start;
      let caught: boolean = false;
      for (let k: number = 0; k < order.length; k++) {
        const result: IStaggerStepResult = take(
          state,
          order[k]!,
          k === 0 ? reaction : 0,
          k === 0 && sideways && order[0] === first,
        );
        state = result.state;
        if (result.done === null) break;

        // A step that catches the body may end the order, or another may
        // follow it: the weight still has to reach the landed foot, and a
        // catch the close cannot hold is held by a further step.
        if (result.done && k === order.length - 1) caught = true;
      }
      if (!caught) continue;
      const recovery: IStaggerRecovery | null = close(
        state,
        order[order.length - 1]!,
      );
      if (recovery === null) continue;
      if (!admitted) return recovery;

      // The catching steps were admitted as they were taken; then the close
      // at its mid-swing and landing, and the body at rest.
      const last: IStaggerRecoveryStep = recovery.steps.at(-1)!;
      if (
        admission!.plain(recovery)([
          last.start,
          (last.start + last.land) / 2,
          last.land,
          recovery.settled,
        ])
      )
        return recovery;
    }
    return null;
  };
}
