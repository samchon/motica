import { AutoMovieEngineBoneIndex } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  AutoMovieHumanoidBone,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanPerformance,
} from "@automovie/interface";

import { personContactSupport } from "../law/personContactSupport";
import type { IHumanSimulationMember } from "./IHumanSimulationMember";
import type { IArm } from "./bind-human-simulation-grips/IArm";
import type { IClock as IBindHumanSimulationGripsClock } from "./bind-human-simulation-grips/IClock";
import type { IGrip as IBindHumanSimulationGripsGrip } from "./bind-human-simulation-grips/IGrip";
import type { IGripping } from "./bind-human-simulation-grips/IGripping";
import { LEFT_ARM } from "./bind-human-simulation-grips/LEFT_ARM";
import { RIGHT_ARM } from "./bind-human-simulation-grips/RIGHT_ARM";
import { colliders } from "./bind-human-simulation-grips/colliders";
import { nearest } from "./bind-human-simulation-grips/nearest";
import { prepareGripping } from "./bind-human-simulation-grips/prepareGripping";
import { rides } from "./bind-human-simulation-grips/rides";
import { steps } from "./bind-human-simulation-grips/steps";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

/**
 * The grips one simulated performer holds on another inside a window, each as
 * the solver's collider relationship: a hand's contact window of kind `grip`
 * whose support is a person the window also simulates.
 *
 * The gripping hand's actuator chain is its upper arm, forearm and the segment
 * that carries the hand: the hand's own, or the forearm when the window welds
 * the hand into it (`weldHumanSimulationProfile`). The receiver is the
 * partner's segment that carries the gripped region or bone, the nearest
 * profile segment up the rig when the bone carries none. Of the hand's own
 * colliders, wherever they ride, and the receiver's, the pair nearest each
 * other in the sampled poses at the grip's first step is the pair bound, the
 * pair the authored grip actually closes.
 * Parameter performance: The performance the window samples.
 * Parameter members: The simulated performers, in the window's order.
 * Parameter clock: The window's first film second, interval count and rate.
 * Returns: The grips, in performer then placement order.
 * When a gripping arm has no actuator segment in the
 * profile.
 */
export function bindHumanSimulationGrips(
  performance: IAutoMovieMotionHumanPerformance.IView,
  members: readonly IHumanSimulationMember[],
  clock: IBindHumanSimulationGripsClock,
): IAutoMovieResult<IBindHumanSimulationGripsGrip[], IAutoMovieMotionError, null> {
  const gripping: readonly IGripping[] = members.map(prepareGripping);
  const grips: IBindHumanSimulationGripsGrip[] = [];
  const errors: IAutoMovieMotionError[] = [];
  for (const [gripper, own] of gripping.entries())
    for (const segment of performance.segments(own.member.subject))
      for (const window of segment.motion.contacts) {
        const support: IAutoMovieMotionHumanContactWindow.ISupport =
          window.support;
        if (
          window.kind !== "grip" ||
          support.kind !== "person" ||
          (window.part !== "leftHand" && window.part !== "rightHand")
        )
          continue;
        const { subject, body }: IHumanSimulationMember = own.member;
        const gripped: number = members.findIndex(
          (other: IHumanSimulationMember): boolean =>
            other.subject === support.subject,
        );
        if (gripped === -1 || support.subject === subject) continue;
        const partner: IGripping = gripping[gripped]!;
        const span: readonly [number, number] = steps(segment, window, clock);
        if (span[0] >= span[1]) continue;
        const arm: IArm = window.part === "leftHand" ? LEFT_ARM : RIGHT_ARM;
        const previous: number = errors.length;
        for (const bone of arm.chain)
          if (own.places[AutoMovieEngineBoneIndex[bone]] === undefined)
            errors.push(toHumanMotionError({
              kind: "parameter",
              axis: "window.subjects",
              value: subject,
              feasible: null,
              reason: `${subject}'s physical profile has no ${bone} segment for its grip on ${support.subject}`,
              fix: "simulate a body whose profile carries the arm's segments",
              performer: subject,
            }, clock.start + span[0] / clock.rate));
        if (errors.length !== previous) continue;

        // The hand rides its carrier when the window welds it
        // (`weldHumanSimulationProfile`), so the chain ends at the carrier and
        // the bound collider is one of the hand's own, wherever it rides.
        const carried: AutoMovieHumanoidBone = own.carrier(arm.hand);
        const carriedIndex: number = AutoMovieEngineBoneIndex[carried];
        const chain: AutoMovieHumanoidBone[] = [
          ...arm.chain,
          ...(carried === arm.chain[0] || carried === arm.chain[1]
            ? []
            : [carried]),
        ];
        const destination: ReturnType<typeof personContactSupport> =
          personContactSupport(support);
        const held: AutoMovieHumanoidBone =
          destination.type === "region"
            ? partner.member.body.surfaces.regions[destination.region].bone
            : destination.bone;
        const receiver: AutoMovieHumanoidBone = partner.carrier(held);
        const first: readonly [string, string] = nearest(
          colliders(own, carried, span[0], (rider: number): boolean =>
            carried === arm.hand
              ? true
              : rides(body, rider < 0 ? carriedIndex : rider, arm.hand),
          ),
          colliders(partner, receiver, span[0], (): boolean => true),
        );
        grips.push({
          gripper,
          gripped,
          side: arm.side,
          chain,
          source: { bone: carried, shape: first[0] },
          target: { bone: receiver, shape: first[1] },
          start: span[0],
          end: span[1],
        });
      }
  return errors.length === 0
    ? { success: true, value: grips }
    : { success: false, value: null, errors };
}
