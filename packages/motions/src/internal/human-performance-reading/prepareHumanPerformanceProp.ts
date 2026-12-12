import type {
  IAutoMovieMotionHumanPerformanceHold,
  IAutoMovieMotionHumanPerformanceState,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { findHumanProp } from "../action-placement";
import { prepareProp as humanPerformanceHoldPrepareProp } from "../human-contact-windows/human-performance-hold/prepareProp";
import type { IHumanPerformanceState } from "../performance-state/IHumanPerformanceState";

/**
 * A prop's world frame at a film second: its rest frame, or the bone it is
 * worn on, until a hand grips it, then carried by the gripping hand with the
 * offset it had when the grip closed, and left where the last grip released
 * it. A worn span is a grip by a bone: from the film's start for a prop
 * declared worn, from the instant an action puts it on
 * (`IHumanActionPlan.wears`), each to the next grip that takes it off; a prop
 * initially mounted or placed by an action (`IHumanActionPlan.mounts`) rides
 * the other prop's posed socket in the same way.
 *
 * A grip is any action's contact window of kind `grip` on a hand whose
 * support is this prop. The hand's grip socket rides the hand bone, so the
 * prop is a child of the hand while held: the rigid coupling of the engine's
 * `IAutoMovieAttachment`, a bone plus an offset, with the offset captured at
 * the grip's start instead of authored. When grips overlap (a handover), the
 * one that closed last carries the prop, unless it is the other hand of the
 * performer already carrying it, which only steadies it (a camera held in
 * both hands). Two hands that close on it at the same instant take it
 * together: the prop is one rigid thing between the two fists, each grip
 * socket keeping its place on it (`HumanPropHold`; a sled pushed by its two
 * handles). A hold an action leaves (`IHumanActionPlan.holds`) is a grip
 * lasting until a later action takes that hand over. Released props stay
 * where the last grip to end released them; falling is the physics layer's. A
 * line running to the prop from another (`IAutoMovieMotionHumanProp.tethers`)
 * holds it within the line's length while no hand or wear carries it.
 *
 * A grip carries the prop only after it closes: at its first second the prop
 * is where it was, which is where the offset the grip keeps puts it then. The
 * offset is read off the hand at that second, whose pose may be an action
 * reading the prop; read there by the closing grip, the frame would wait on
 * itself.
 *
 * A performer reading a prop they carry themselves (`own`) reads it on their
 * own body as the read gives it (an action's, as it entered the action), as a
 * performer reads their own region: their displayed bones at that second are
 * the posture still being solved, and through the hand that carries the prop
 * they read the action reading it (a reload pressing the magazine of the gun
 * the other hand holds).
 * Parameter subject: The prop.
 * Returns: The reader of its frame at a film second, with the performer
 * reading the prop and their own bones, for a prop they may carry.
 */
export function prepareHumanPerformanceProp(
  self: IHumanPerformanceState,
  subject: string,
): (
  t: number,
  own?: IAutoMovieMotionHumanPerformanceHold.IPropOwn,
) => IAutoMovieRigidTransform {
  const display:
    | IAutoMovieMotionHumanPerformanceState.IPropDisplay
    | undefined = findHumanProp(self, subject)?.display;
  if (display === undefined)
    return humanPerformanceHoldPrepareProp(self, subject);
  return display.frame;
}
