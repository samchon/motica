import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { AutoMovieEngineKeyframeSearch } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanManoeuvre,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { ICrossingStretch } from "./ICrossingStretch";
import type { ICrossingWalker } from "./ICrossingWalker";
import type { IPrepared as IHumanFormationPrepared } from "./human-formation/IPrepared";
import { create as humanFormationPrepare } from "./human-formation/create";
import type { IMember as IManoeuvreCrossingsMember } from "./manoeuvre-crossings/IMember";

/**
 * Prepare a part's way: where it is at a time after the word. A part with a
 * station is read on the station's formation; otherwise it walks its corners at
 * its speed from its delay, its arc lengths and the span of each stretch laid
 * once.
 *
 * @param part The part.
 * @param member The part's member.
 * @param speed The travel's speed, metres per second.
 * @param at The word's film second.
 * @returns The part's walker.
 */
export function prepareCrossingWalker(
  part: IAutoMovieMotionHumanManoeuvre.IPart,
  member: IManoeuvreCrossingsMember,
  speed: number,
  at: number,
): IAutoMovieResult<ICrossingWalker, IAutoMovieMotionError, null> {
  const last: IAutoMovieVector3 = part.via[part.via.length - 1]!;
  if (part.station !== undefined) {
    const admitted: ReturnType<typeof humanFormationPrepare> = humanFormationPrepare(part.station.formation);
    if (!admitted.success) return { ...admitted, value: null };
    const prepared: IHumanFormationPrepared = admitted.value;
    const slot: ReturnType<IHumanFormationPrepared["slot"]> = prepared.slot(
      part.station.slot,
    );
    if (!slot.success) return withContactWarnings(slot, admitted);
    const read: typeof slot.value = slot.value;
    const where: (t: number) => IAutoMovieVector3 = (t: number): IAutoMovieVector3 => read(at + t).at;
    const value: ICrossingWalker = {
      member,
      where,
      first: where(0),
      last,
      end: (prepared.end ?? at) - at,
    };
    return withContactWarnings({ ...slot, value }, admitted);
  }
  const arcs: number[] = [0];
  for (let k: number = 1; k < part.via.length; ++k)
    arcs.push(
      arcs[k - 1]! +
        Math.hypot(
          part.via[k]!.x - part.via[k - 1]!.x,
          part.via[k]!.z - part.via[k - 1]!.z,
        ),
    );
  const stretches: ICrossingStretch[] = [];
  for (let k: number = 0; k + 1 < part.via.length; ++k)
    stretches.push({
      start: arcs[k]!,
      span: arcs[k + 1]! - arcs[k]!,
      from: part.via[k]!,
      dx: part.via[k + 1]!.x - part.via[k]!.x,
      dz: part.via[k + 1]!.z - part.via[k]!.z,
    });
  const reached: ReturnType<
    typeof AutoMovieEngineKeyframeSearch.prepareFirstAfter
  > = AutoMovieEngineKeyframeSearch.prepareFirstAfter(
    arcs.length,
    (index: number): number => arcs[index]!,
  );
  const where: (t: number) => IAutoMovieVector3 = (t: number): IAutoMovieVector3 => {
    if (part.via.length === 1) return part.via[0]!;
    const s: number = Math.max(0, (t - part.delay) * speed);
    // The last stretch that has started at the arc distance, so a corner
    // belongs to the stretch it opens; the last stretch for any beyond it.
    const stretch: ICrossingStretch =
      stretches[
        Math.min(stretches.length - 1, Math.max(0, reached(s) - 1))
      ]!;
    const u: number =
      stretch.span < 1e-12
        ? 1
        : Math.min(1, (s - stretch.start) / stretch.span);
    return {
      x: stretch.from.x + stretch.dx * u,
      y: 0,
      z: stretch.from.z + stretch.dz * u,
    };
  };
  const value: ICrossingWalker = {
    member,
    where,
    first: where(0),
    last,
    end: part.delay + arcs[arcs.length - 1]! / speed,
  };
  return { success: true, value };
}
