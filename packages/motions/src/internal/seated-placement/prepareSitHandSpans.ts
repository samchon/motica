import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanArmPlanned,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareSitHandMeet } from "../body-kinematics/prepareSitHandMeet";
import { trajectoryHumanLegs } from "../limb-swivel/trajectoryHumanLegs";
import { SIDES } from "../reference-frames/SIDES";
import type { TrajectoryHumanLegsSeeded } from "../rider-placement/mount-transfers/TrajectoryHumanLegsSeeded";
import type { IBraced } from "./prepare-sit-hand-spans/IBraced";
import type { IHand as ISitHandSpansHand } from "./sit-hand-spans/IHand";
import type { IProps as ISitHandSpansProps } from "./sit-hand-spans/IProps";
import type { ISpans as ISitHandSpansSpans } from "./sit-hand-spans/ISpans";
import { prepareProgress } from "./sit-hand-spans/prepareProgress";

/**
 * Prepare a sit's legs, planned once over it (`trajectoryHumanLegs`: every reader of its
 * posture places them at this trajectory, `IAutoMovieHumanLimbGoal.seed`, so the
 * thighs the hands are laid on are the thighs shown), and when each hand leaves
 * its hanging rest and when it rests, and how far it is on the way at a second.
 * A hand with an armrest is brought onto it from `reaching` of the descent to
 * seat contact. A hand with none hangs while the thighs come up under it and is
 * laid on its thigh from contact to seated; a hanging hand its rising thigh
 * meets before the seat takes the body (`sitHandMeet`, the body's own geometry)
 * lands on the thigh as the thigh comes up instead: its rest opens at that
 * instant, reached over the law's own reach time (seated less contact). The
 * trajectory and the meeting instants are read once, here, at plan time.
 * Parameter props: The sit's timing, its lowering, its armrests and the entry.
 * Returns the legs' stamp and each hand's span and progress. A refused leg
 * trajectory leaves no thigh path on which to schedule the hands.
 */
export function prepareSitHandSpans(
  props: ISitHandSpansProps,
): IAutoMovieResult<ISitHandSpansSpans, IAutoMovieMotionError, null> {
  const { contact, descent, duration }: ISitHandSpansProps = props;
  const hands: readonly IBraced[] = SIDES.map(
    (side: AutoMovieHumanSide): IBraced => ({
      side,
      braced: props.armrest(side),
    }),
  );
  const seeded: ReturnType<typeof trajectoryHumanLegs> = trajectoryHumanLegs({
    body: props.body,
    posture: props.lowered,
    span: { start: 0, end: duration },
    instants: [contact, descent],
    entry: props.entry,
  });
  if (!seeded.success) return seeded;
  const legs: TrajectoryHumanLegsSeeded = seeded.value;
  const meets: Partial<Record<AutoMovieHumanSide, number>> =
    prepareSitHandMeet({
      body: props.body,
      entry: props.entry,
      sides: hands
        .filter(({ braced }: IBraced): boolean => !braced)
        .map(({ side }: IBraced): AutoMovieHumanSide => side),
      end: contact,
    })(
      (t: number): IAutoMovieMotionHumanPosture => legs(props.lowered(t), t),
    );
  function prepareHand({ side, braced }: IBraced): ISitHandSpansHand {
    const span: IAutoMovieMotionHumanArmPlanned.ISpan = spanOf(
      braced,
      meets[side],
    );
    return { span, progress: prepareProgress(span) };
  }
  function spanOf(
    braced: boolean,
    meet: number | undefined,
  ): IAutoMovieMotionHumanArmPlanned.ISpan {
    if (braced)
      return {
        start: props.reaching * descent,
        ready: contact,
        relax: duration,
        end: duration,
      };
    return meet !== undefined && meet < contact
      ? {
          start: Math.max(0, meet - (descent - contact)),
          ready: meet,
          relax: duration,
          end: duration,
        }
      : { start: contact, ready: descent, relax: duration, end: duration };
  }
  const [left, right] = hands as [IBraced, IBraced];
  return { ...seeded, value: { legs, left: prepareHand(left), right: prepareHand(right) } };
}
