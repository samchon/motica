import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanFloorStretch,
  IAutoMovieMotionHumanStretch,
} from "@automovie/interface";

import { stretch as stretchingStretch } from "../internal/stretching/stretch";
import { prepareFloorFold } from "../internal/stretching/prepareFloorFold";
import { preparePnfHamstring } from "../internal/stretching/preparePnfHamstring";

/** Supported standing and floor stretches held and released. */
export namespace AutoMovieMotionHumanStretching {
  /**
   * Fold forward from the long sit with both heels kept on the floor.
   *
   * @param context The seated entry, authored bend and seconds.
   * @returns The seated movement and its held reach, or entry, timing or fit findings.
   * @mechanics delegated
   */
  export function seatedFold(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanFloorStretch.IFold>,
  ): ReturnType<typeof prepareFloorFold> {
    return prepareFloorFold(context);
  }

  /**
   * Fold toward one extended leg while the opposite sole meets its inner thigh.
   *
   * @param context The seated entry, extended side and authored leg angles.
   * @returns The same seated reach clock with a held relative foot contact,
   *   or a finding about the fold or a missed inner thigh contact.
   * @mechanics delegated
   */
  export function hurdlerStretch(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanFloorStretch.IHurdler>,
  ): ReturnType<typeof prepareFloorFold> {
    return prepareFloorFold(context);
  }

  /**
   * Raise and hold the straight leg for a partner-assisted contract-relax stretch.
   *
   * The partner acquires the calf at `reachEnd1` with a live touch hold.
   * The stretched limb keeps its angle through `contract`, advances from
   * `relax`, and holds at `reachEnd2` before release. The back stays on the
   * support. Feland and Marin (2004) used an isometric contraction followed
   * by a relaxed hamstring stretch.
   *
   * @param context The supine entry and authored leg angles and phase seconds.
   * @returns The stretched performer's movement and the partner's timing cues,
   *   or findings about the entry, angle, timing or joint fit.
   * @see https://doi.org/10.1136/bjsm.2003.010967
   * @mechanics delegated
   */
  export function pnfHamstring(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanFloorStretch.IPnf>,
  ): ReturnType<typeof preparePnfHamstring> {
    return preparePnfHamstring(context);
  }

  /**
   * Enter a standing static stretch, hold it at the depth's share of the joint
   * range and release it.
   *
   * The phrase enters over 1.5 s (the defaults key `stretch.enter`), holds
   * `hold` seconds (`stretch.hold`, 30 s, Bandy, Irion and Briggler 1997) and
   * releases over 1.5 s; the manner scales the moving phases by its tempo and
   * the hold by its hold factor. `mild` uses half of each joint's range and
   * `moderate` 0.9 of it (`stretch.mild`, `stretch.moderate`), read on the
   * performer's own ranges. `side` names the stretched side, so a side bend
   * leans away from it, and the front leg of a yoga pose.
   *
   * - `neckSide`: the head rolls toward the other shoulder, the neck and the
   *   head each within its own lateral range.
   * - `crossBody`: the stretched arm crosses in front of the chest until its
   *   wrist passes the other shoulder, and the opposite palm meets its elbow.
   * - `overheadSide`: both arms rise overhead by their own joint angles
   *   (`stretch.overheadShoulder`, `stretch.overheadElbow`), the palms facing
   *   in, while the spine bends toward the other side over planted feet, the
   *   arms riding the chest.
   * - `calf`: the weight shifts over the other foot over a third of the entry
   *   seconds, the `side` foot leaves at `lift`, steps straight back over two
   *   thirds and lands at `landed`, the weight held over the front foot until
   *   mid-swing (Jian et al. 1993); the hips travel forward over the bending
   *   front knee, its shank upright, until the straight rear leg leans by the
   *   depth's share of that ankle's dorsiflexion range with the heel down,
   *   the trunk tipping forward along that leg by any lean beyond the share
   *   of the hip's extension range. The release travels back, the foot steps
   *   forward from `gathered`, lands beside the other at `returned`, the
   *   weight returns to the middle over a third of the entry, and the act
   *   stands on both feet from `settled` for 0.3 s.
   * - `quadriceps`: the hips shift over the opposite sole before the named
   *   foot lifts. The raised knee bends at least 130 degrees and its same-side
   *   hand closes around the ankle.
   * - `tree`: the hips make the same transfer, and the lifted sole faces into
   *   the middle of the standing calf. The raised knee opens outward and the
   *   palms meet in front of the sternum.
   * - `warriorOne`, `warriorTwo`, `triangle` (B. K. S. Iyengar, Light on
   *   Yoga, 1966): the foot behind the `side` leg steps straight back and
   *   lands turned out by `atan(E / D)` of its ankle's frontal and
   *   dorsiflexion ranges, within the share of its hip's rotation, so the
   *   ankle carries the rear leg's lean on both axes. Warrior I sinks over
   *   the upright front shank until that thigh is level or a range ends, the
   *   pelvis square and tilting forward by the rear lean beyond the hip's
   *   extension, the spine extending by as much and the arms overhead (the
   *   overhead side bend's keys). Warrior II sinks the same way with the
   *   pelvis opened toward the rear leg by the front hip's external rotation,
   *   the spine turning the chest on toward facing across the stance, the
   *   arms level and straight along it and the head turned toward the front
   *   hand. Triangle keeps both legs straight, opens the pelvis the same way,
   *   tilts it over the front leg by what that hip's range leaves, bends the
   *   spine toward it by its lateral range and turns the head up, the arms in
   *   one line across the chest. The phrase and its events are the calf
   *   stretch's.
   *
   * Every pose reports `enter`, `reachEnd` and `release`. The single-leg
   * poses add `lift`, `returned` and `settled`; the split-stance poses also
   * add `landed` and `gathered`. Cuts blend smoothly from `settled` for a
   * single-leg or split stance, and at any second for the other poses.
   * A same-body contact moves with the bone it touches and bears zero
   * external weight.
   *
   * @param context The standing entry and the stretch.
   * @returns The prepared stretch.
   * @throws {Error} `parameter` on a negative `hold`,
   *   or on `kind` when a split stance needs more ankle dorsiflexion. `base`
   *   on an incompatible entry, `reach` if the same-body targets cannot be
   *   fitted within the performer's joint ranges.
   * @mechanics local the depth's share of each joint's lateral range
   *   (`stretch`), the calf stretch's split stance in closed form from the
   *   leg's lengths (`stretchCalf`), the yoga poses' stances and keys in
   *   closed form from the leg's lengths and the joints' ranges
   *   (`stretchYoga`), the split stance's phrase (`stretchStance`), and the
   *   relative contacts solved with the bearing feet (`stretchSelfContact`)
   */
  export function stretch(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanStretch.IParams>,
  ): ReturnType<typeof stretchingStretch> {
    return stretchingStretch(context);
  }
}
