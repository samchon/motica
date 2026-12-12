import type { IAutoMovieGaitTable } from "@automovie/interface";

import { admitQuadrupedGaitArchetype } from "../internal/quadruped-gait/admitQuadrupedGaitArchetype";
import { admitPhaseQuadrupedGaitArchetype } from "../internal/quadruped-gait/admitPhaseQuadrupedGaitArchetype";
import { admitRangeQuadrupedGaitArchetype } from "../internal/quadruped-gait/admitRangeQuadrupedGaitArchetype";
import { QUADRUPED_GAIT_LIMBS } from "../internal/quadruped-gait/QUADRUPED_GAIT_LIMBS";
import { QUADRUPED_LEADED_GAITS } from "../internal/quadruped-gait/QUADRUPED_LEADED_GAITS";
import { admitTimingQuadrupedGaitArchetype } from "../internal/quadruped-gait/admitTimingQuadrupedGaitArchetype";
import { scaleQuadrupedGaitArchetype } from "../internal/quadruped-gait/scaleQuadrupedGaitArchetype";
import { readTimingQuadrupedGaitArchetype } from "../internal/quadruped-gait/readTimingQuadrupedGaitArchetype";
import type { AutoMovieArchetypeQuadruped } from "./AutoMovieArchetypeQuadruped";
import type { AutoMovieArchetypeQuadrupedBody } from "./AutoMovieArchetypeQuadrupedBody";
import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";

/**
 * Reads stride periods, stance fractions and touchdown phases from species
 * tables.
 */
export namespace AutoMovieArchetypeQuadrupedGait {
  /**
   * Closed names for gait clocks, from walking to leaded, ambling and collected
   * gaits. A species supplies only the clocks it supports.
   */
  export type Gait =
    | "walk"
    | "trot"
    | "tolt"
    | "pace"
    | "runningWalk"
    | "rack"
    | "foxTrot"
    | "pasoLlano"
    | "pasoCorto"
    | "canter"
    | "gallop"
    | "passage"
    | "piaffe"
    | "reinBack";

  /** Gaits with separate mirrored leads, `canter` and `gallop`. */
  export const LEADED: readonly Gait[] = QUADRUPED_LEADED_GAITS;

  /**
   * Trunk oscillation cycles per stride. Canter and gallop use one cycle. Every
   * other declared gait uses two.
   */
  export const BEATS: Readonly<Record<Gait, number>> = {
    walk: 2,
    trot: 2,
    tolt: 2,
    pace: 2,
    runningWalk: 2,
    rack: 2,
    foxTrot: 2,
    pasoLlano: 2,
    pasoCorto: 2,
    canter: 1,
    gallop: 1,
    passage: 2,
    piaffe: 2,
    reinBack: 2,
  };

  /** Left or right lead of a canter or gallop. */
  export type Lead = "left" | "right";

  /** Names a gait and its lead for a query of one stride. */
  export interface IStride {
    /** Gait to read from the species table. */
    gait: Gait;

    /** Side used to mirror phases for a canter or gallop. */
    lead: Lead;
  }

  /**
   * A quadruped gait: the shared legged contract over this vocabulary and the
   * four hooves or paws.
   */
  export type IGait =
    IAutoMovieGaitTable.IGait<AutoMovieArchetypeQuadrupedBody.Limb>;

  /**
   * A quadruped species' gait table: the shared legged contract over this gait
   * vocabulary and the four limbs. Species producers own its values.
   */
  export type ITable = IAutoMovieGaitTable<
    Gait,
    AutoMovieArchetypeQuadrupedBody.Limb
  >;

  /**
   * The four limbs every quadruped table declares, left fore first as the
   * stride's reference foot, each with its pair and side.
   */
  export const LIMBS: readonly IAutoMovieGaitTable.ILimb<AutoMovieArchetypeQuadrupedBody.Limb>[] = QUADRUPED_GAIT_LIMBS;

  /**
   * Species identity for refusals and the gait table for clock and phase
   * queries.
   */
  export type ClockSource = Pick<
    AutoMovieArchetypeQuadruped.ISpecies,
    "archetype" | "table"
  >;

  /** Stride period, timing spread and planted fractions at a requested speed. */
  export interface ITiming {
    /** Stride duration in seconds, after tempo displacement and height scaling. */
    stride: number;

    /** Height-scaled stride-time spread in seconds. */
    deviation: number;

    /** Fore-foot stance time divided by the interpolated period before tempo. */
    duty: number;

    /**
     * Hind-foot stance fraction when either bracket row authors a pair-specific
     * contact duration. When absent, use `duty`.
     */
    hindDuty?: number;
  }

  /**
   * Looks up one gait's table.
   *
   * @param species Species identity and admitted gait table.
   * @param gait Name of the gait to find.
   * @returns The stored gait definition.
   * The failure reports these input findings. If the gait is absent. The refusal
   *   lists the automatic gait alternatives.
   */
  export function of(species: ClockSource, gait: Gait): AutoMovieArchetype.IAdmission<IGait> {
    return admitQuadrupedGaitArchetype(species, gait);
  }

  /**
   * Computes the speed and time scale for a query at a given height.
   *
   * @param species Clock source with its declared scaling and reference height.
   * @param withers Withers height in metres.
   * @returns One for absolute scaling. Otherwise the square root of the query
   *   height divided by reference height. This is a provisional similarity
   *   based on withers height.
   */
  export function scale(species: ClockSource, withers: number): number {
    return scaleQuadrupedGaitArchetype(species, withers);
  }

  /**
   * Reads a gait's inclusive speed interval at the supplied height.
   *
   * @param species Species identity and admitted clock table.
   * @param gait Name of the gait to query.
   * @param withers Withers height in metres. Defaults to the table reference.
   * @returns Minimum and maximum metres per second. Both are the same for a
   *   single-point clock.
   * The failure reports these input findings. If the gait is absent.
   */
  export function range(
    species: ClockSource,
    gait: Gait,
    withers: number | undefined = undefined,
  ): AutoMovieArchetype.IAdmission<IRangeResult> {
    return admitRangeQuadrupedGaitArchetype(species, gait, withers);
  }

  /**
   * Samples the admitted clock at a speed within its inclusive range.
   *
   * Interpolates the bracketing rows at equivalent reference speed and scales
   * the resulting stride and spread. `tempo` changes period by its share of
   * that spread. Both duty factors still use the period before that change.
   *
   * @param species Species identity and admitted clock table.
   * @param gait Name of the gait to query.
   * @param speed Speed in metres per second within the height-scaled range.
   * @param tempo Displacement from −1 to 1 through the declared timing spread.
   *   Defaults to zero.
   * @param withers Positive withers height in metres. Defaults to the table's
   *   reference height.
   * @returns The clock and planted fractions. A bracket using the default
   *   contact duration for both pairs omits the separate hind duty.
   * The failure reports these input findings. For an unknown gait, or a speed, tempo
   *   or height outside its range.
   */
  export function timing(
    species: ClockSource,
    gait: Gait,
    speed: number,
    tempo: number | undefined = undefined,
    withers: number | undefined = undefined,
  ): AutoMovieArchetype.IAdmission<ITiming> {
    return readTimingQuadrupedGaitArchetype(species, gait, speed, tempo, withers);
  }

  /** Read timing at a speed, reporting any violation of the prepared domain. */
  export type TimingReader = (speed: number) => AutoMovieArchetype.IAdmission<ITiming>;

  /** Bind a gait table and height once, retaining all preparation findings. */
  export function prepareTiming(
    species: ClockSource,
    gait: Gait,
    tempo: number | undefined = undefined,
    withers: number | undefined = undefined,
  ): AutoMovieArchetype.IAdmission<TimingReader> {
    const prepared: ReturnType<typeof admitTimingQuadrupedGaitArchetype> =
      admitTimingQuadrupedGaitArchetype(species, gait, tempo, withers);
    if (!prepared.success) return prepared;
    const read: TimingReader = (speed: number): AutoMovieArchetype.IAdmission<ITiming> =>
      prepared.value.contains(speed)
        ? { success: true, value: prepared.value.sample(speed) }
        : { success: false, value: null, errors: [prepared.value.finding(speed)] };
    return { ...prepared, value: read };
  }

  /**
   * Reads a foot's touchdown as a fraction of the stride.
   *
   * Right lead mirrors the four leaded offsets, then restarts the clock at left
   * fore touchdown. Other gaits use the stored offsets for both leads.
   *
   * @param species Species identity and admitted timing table.
   * @param stride Gait and lead being evaluated.
   * @param limb Foot to read.
   * @returns Touchdown phase from zero up to one, excluding one.
   * The failure reports these input findings. If the gait is absent.
   */
  export function phase(
    species: ClockSource,
    stride: IStride,
    limb: AutoMovieArchetypeQuadrupedBody.Limb,
  ): AutoMovieArchetype.IAdmission<number> {
    return admitPhaseQuadrupedGaitArchetype(species, stride, limb);
  }

  /** The result of `range`. */
  export interface IRangeResult {
    /** The gait's least speed at the height, metres per second. */
    minimum: number;

    /** The gait's greatest speed at the height, metres per second. */
    maximum: number;
  }
}
