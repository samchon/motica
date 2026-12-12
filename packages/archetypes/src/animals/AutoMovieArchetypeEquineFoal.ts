import type { IAutoMovieArchetypeError, IAutoMovieResult, IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeRide } from "../core/AutoMovieArchetypeRide";
import type { IEquineRecumbencyCue } from "../internal/equine-body-placement/IEquineRecumbencyCue";
import { foalingEquineFoalArchetype } from "../internal/equine-body-placement/foalingEquineFoalArchetype";
import { followEquineFoalArchetype } from "../internal/equine-body-placement/followEquineFoalArchetype";
import { sucklingEquineFoalArchetype } from "../internal/equine-body-placement/sucklingEquineFoalArchetype";
import { udderEquineFoalArchetype } from "../internal/equine-body-placement/udderEquineFoalArchetype";
import type { AutoMovieArchetypeEquineExpressionCue } from "./AutoMovieArchetypeEquineExpressionCue";
import type { AutoMovieArchetypeEquineLibertyCue } from "./AutoMovieArchetypeEquineLibertyCue";
import type { AutoMovieArchetypeQuadrupedBody } from "./AutoMovieArchetypeQuadrupedBody";

/**
 * A mare and her foal: following at her flank, suckling, and the foaling.
 *
 * A following foal's trajectory is the mare's own path read every `STEP` seconds
 * and offset to her flank in her heading's frame, ridden as a timed trajectory on
 * the foal's own gait table, so its gait follows its speed as hers does.
 * Suckling is a touching muzzle reach of the foal onto the mare's udder, read
 * from her trunk bar: `HANG` below its underside at `UDDER` of the bar from the
 * rear, the coarse body drawing no udder of its own. The foaling lies the mare
 * down on her side with her limbs extended; the newborn appears lying behind
 * her at the delivery, rises through the shared sternal rest's rise and, once
 * both stand, walks round to her flank, turns in to face her udder and makes
 * its first suckling attempts. The offsets and the udder's place are authored.
 */
export namespace AutoMovieArchetypeEquineFoal {
  /** Where a following foal keeps to. */
  export interface IFollow {
    /** The mare's side it keeps to. */
    side: AutoMovieArchetypeEquineExpressionCue.Side;

    /** Metres out from the mare's centre line. */
    out: number;

    /** Metres back from the mare's centre. */
    back: number;
  }

  /** The foaling's timing. */
  export interface IFoaling {
    /** Film second the mare starts lying down. */
    from: number;

    /**
     * The mare's lateral recumbency, its side, transition and hold, her limbs
     * extended.
     */
    mare: Lying;

    /** Film second the foal is delivered, while the mare lies on her side. */
    delivery: number;

    /** The foal's rest, whose rise it plays from lying. */
    foal: AutoMovieArchetypeEquineLibertyCue.Rest;

    /** Metres behind the mare's centre the foal lies. */
    behind: number;

    /** The foal's first suckling attempts once it and the mare stand, if any. */
    suckle?: INurse;
  }

  /**
   * A newborn's first suckling: it walks to the mare's flank and reaches for
   * her udder.
   */
  export interface INurse {
    /** The mare's side the foal suckles from. */
    side: AutoMovieArchetypeEquineExpressionCue.Side;

    /** Seconds the suckling lasts once the muzzle is on the udder. */
    duration: number;
  }

  /**
   * A foal's ride following a mare.
   *
   * @param foal The foal at rest.
   * @param mare The mare's ride.
   * @param keep Where the foal keeps to.
   * @returns The foal's ride over the mare's duration.
   */
  export function follow<Id extends string, D extends string>(
    foal: AutoMovieArchetype<Id, D | AutoMovieArchetypeQuadrupedBody.Dimension>,
    mare: AutoMovieArchetypeRide.IRide<
      Id,
      D | AutoMovieArchetypeQuadrupedBody.Dimension
    >,
    keep: IFollow,
  ): AutoMovieArchetype.IAdmission<
    AutoMovieArchetypeRide.IRide<Id, D | AutoMovieArchetypeQuadrupedBody.Dimension>
  > {
    return followEquineFoalArchetype<Id, D>(foal, mare, keep);
  }

  /**
   * The mare's udder in a sample, world metres: `HANG` below the underside of
   * her trunk bar at `UDDER` of it from the rear.
   *
   * @param mare A sample of the mare.
   * @returns The udder.
   */
  export function udder<Id extends string, D extends string>(
    mare: AutoMovieArchetypeRide.IPose<Id, D>,
  ): IAutoMovieVector3 {
    return udderEquineFoalArchetype<Id, D>(mare);
  }

  /**
   * A foal's suckling: a touching muzzle reach onto the mare's udder over a
   * window.
   *
   * @param mare The mare's ride.
   * @param window The suckling's window.
   * @returns The foal's expression cue.
   */
  export function suckling<Id extends string, D extends string>(
    mare: AutoMovieArchetypeRide.IRide<Id, D>,
    window: AutoMovieArchetypeEquineExpressionCue.IWindow,
  ): AutoMovieArchetypeEquineExpressionCue.IReach {
    return sucklingEquineFoalArchetype<Id, D>(mare, window);
  }

  /**
   * The foaling: the mare lies down on her side, the foal is delivered lying
   * behind her and rises.
   *
   * @param mare The mare at rest.
   * @param ride The mare's ride, halted where she foals.
   * @param foal The newborn at rest.
   * @param timing The foaling's timing.
   * @returns The mare's and foal's rides. A refusal retains each admitted ride.
   */
  export function foaling<Id extends string, D extends string>(
    mare: AutoMovieArchetype<Id, D | AutoMovieArchetypeQuadrupedBody.Dimension>,
    ride: AutoMovieArchetypeRide.IRide<
      Id,
      D | AutoMovieArchetypeQuadrupedBody.Dimension
    >,
    foal: AutoMovieArchetype<Id, D | AutoMovieArchetypeQuadrupedBody.Dimension>,
    timing: IFoaling,
  ): IAutoMovieResult<IFoalingRides<Id, D>, IAutoMovieArchetypeError, IFoalingFallback<Id, D>> {
    return foalingEquineFoalArchetype<Id, D>(mare, ride, foal, timing);
  }

  /** Mare and foal playback on the foaling clock. */
  export interface IFoalingRides<Id extends string, D extends string> {
    /** The mare's admitted ride and recumbency. */
    readonly mare: AutoMovieArchetypeRide.IRide<Id, D | AutoMovieArchetypeQuadrupedBody.Dimension>;
    /** The foal's admitted delivery and optional nursing. */
    readonly foal: AutoMovieArchetypeRide.IRide<Id, D | AutoMovieArchetypeQuadrupedBody.Dimension>;
  }

  /** Independently admitted playback following a foaling refusal. */
  export interface IFoalingFallback<Id extends string, D extends string> {
    /** The mare's ride, with her recumbency when admitted. */
    readonly mare: IFoalingRides<Id, D>["mare"];
    /** The foal's ride, or null when no delivery was prepared. */
    readonly foal: IFoalingRides<Id, D>["foal"] | null;
  }
}

/** A mare's lying for the foaling: everything but its start. */
type Lying = Omit<IEquineRecumbencyCue, "from">;
