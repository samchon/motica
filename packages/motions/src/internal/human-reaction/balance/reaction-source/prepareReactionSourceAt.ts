import type {
  AutoMovieHumanoidBone,
  IAutoMovieHumanoidSurfaces,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPerformerReader,
  IAutoMovieMotionHumanTarget,
  IAutoMovieMotionTarget,
} from "@automovie/interface";

import {
  prepareResolveHumanTarget,
} from "../../../reference-frames/prepareResolveHumanTarget";
import {
  prepareStrikingRegion,
} from "../../../striking-body/prepareStrikingRegion";
import {
  prepareStrikingRegionPlacement,
} from "../../../striking-body/prepareStrikingRegionPlacement";
import {
  readStrikingRegionFrame,
} from "../../../striking-body/readStrikingRegionFrame";
import type { AtContext } from "./prepare-reaction-source-at/AtContext";

/**
 * Prepare the place a reaction's source is at a second.
 *
 * A person's region is read where that person is at the second, not where
 * the performer saw them a reaction time earlier (`HumanPerception.REACTION`).
 * A reaction is the delay itself. Its start is synced to the stimulus (the
 * contact of a slap, a shove or a grab, a blow's arrival) and its own curve
 * holds its latency (a startle's head at 60 ms), so the stimulus is read where
 * it is then. Read through the perceived aim, a shove's palm was taken from
 * where it had been 0.29 s before the contact, still on its way out from the
 * pusher's side, and the receiver of a shove on the sternum was sent 0.13 m
 * sideways and 61 mm back instead of 0.20 m straight back.
 *
 * @param context The action's context.
 * @param from The source; absent for a reaction without one.
 * @param place The default place when there is no source.
 * @returns The reader of the place at the film second the source is read at
 *   and the performer's posture then: a person's region as that person's
 *   bones show it at the second; any other target as `resolveHumanTarget`
 *   reads it.
 */
export function prepareReactionSourceAt(
  context: Pick<IAutoMovieMotionHumanActionContext, AtContext>,
  from: IAutoMovieMotionTarget | undefined,
  place: IAutoMovieMotionHumanTarget.IDefault,
): ReturnType<typeof prepareResolveHumanTarget> {
  if (from?.kind !== "person") return prepareResolveHumanTarget(context, from, place);
  const other: IAutoMovieMotionHumanPerformerReader = context.performer(
    from.subject,
  );
  const frame: IAutoMovieHumanoidSurfaces.IFrame =
    readStrikingRegionFrame(other.body, from.region);
  const requested: readonly AutoMovieHumanoidBone[] = [frame.bone];
  const read: ReturnType<typeof prepareStrikingRegion> =
    prepareStrikingRegionPlacement(frame);
  const bones: ReturnType<IAutoMovieMotionHumanPerformerReader["prepareBones"]> =
    other.prepareBones(requested);
  return (t: number): ReturnType<ReturnType<typeof prepareResolveHumanTarget>> => ({
    success: true,
    value: { ...read(bones(t)), solid: true },
  });
}
