import type { IAutoMovieConstraintError, IAutoMovieResult } from "@automovie/interface";
import type { AutoMovieMotionHumanPerformance } from "@automovie/motions";
import { strict as assert } from "node:assert";

import { BakedTake } from "../baked/BakedTake";
import type { IPlaygroundComposition } from "../playground/structures/IPlaygroundComposition";
import type { IPlaygroundRefusal } from "../playground/structures/IPlaygroundRefusal";
import { SCENES } from "../scenes/SCENES";
import { SCENE_FPS } from "../scenes/SCENE_FPS";
import { SceneTake } from "../scenes/SceneTake";
import type { IScene } from "../scenes/structures/IScene";
import { TakeCompute } from "../takes/package/TakeCompute";
import type { ITake } from "../takes/structures/ITake";
import { checkEntityTake } from "./checkEntityTake";
import { checkEntityTakeSurfaces } from "./checkEntityTakeSurfaces";

/**
 * Play every published take of the named scenes the way the take worker does,
 * at the scene rate through the exact endpoint.
 *
 * The bake computes only a scene's first take, so a seed, body or skill take a
 * page computes on demand is otherwise first played by a visitor. Each take
 * must preserve its duration and authored entity motion in the baked form.
 * Each take is its own job, so takes can play in separate processes and one
 * refusal does not hide the state of the others. A named check reads the
 * performance its take's job just played, and the bake admits and judges the
 * first takes it computes the same way, so no take is planned twice.
 */
export namespace checkSceneTakes {
  /** One published take of a scene. */
  export interface ITakeJob {
    /** The scene's id. */
    id: string;

    /** The take's place among the scene's takes. */
    index: number;

    /** The take's label, for the report. */
    label: string;
  }

  /** A take as its job played it. */
  export interface IPlayed {
    /** The take's scene. */
    scene: IScene;

    /** The played take. */
    take: IScene.ITake;

    /** The composition the take performs. */
    composition: IPlaygroundComposition;

    /** The performance planned and posed for the track. */
    performance: AutoMovieMotionHumanPerformance;

    /** The take decoded from its baked format. */
    baked: ITake;
  }

  /** What playing one take gave. */
  export type IResult = IResult.ISuccess | IResult.IFailure;
  export namespace IResult {
    /** The take played and round-tripped. */
    export type ISuccess = IAutoMovieResult.ISuccess<Omit<IPlayed, "performance"> & ICastInspection, IFinding>;

    /** The take did not play. */
    export type IFailure = IAutoMovieResult.IFailure<null, IFinding>;

    /** A failed gallery admission named in the verification report. */
    export interface IFinding extends IAutoMovieConstraintError {
      /** The take's public scene id, index and label. */
      job: ITakeJob;

      /** The original refusal when take preparation failed. */
      refusal?: IPlaygroundRefusal;
    }


    interface ICastInspection {
      performance: AutoMovieMotionHumanPerformance | undefined;
    }
  }

  /** A named check's reading of some played takes of one scene. */
  export interface IReader {
    /** The scene's id. */
    scene: string;

    /** The places of the takes it reads among the scene's takes. */
    takes: readonly number[];

    /**
     * Assert on one played take.
     *
     * @throws AssertionError When the take breaks the check.
     */
    read: (played: IPlayed) => void;
  }

  /**
   * List the takes of the named scenes.
   *
   * @param ids The scene ids to play; each must name a listed scene that plays.
   * @returns Every take, scene by scene in the given order.
   * @throws AssertionError When an id names no scene with a composition, or a
   *   scene marked refused.
   */
  export function list(ids: readonly string[]): ITakeJob[] {
    return ids.flatMap((id: string): ITakeJob[] => {
      const takes: IScene["takes"] = scene(id).takes;
      assert.ok(takes.length > 0, `${id} has no published take`);
      return takes.map(
        ({ label }: IScene["takes"][number], index: number): ITakeJob => ({
          id,
          index,
          label,
        }),
      );
    });
  }

  /**
   * The composition one take performs: its scene's composition with the take
   * applied, as the take worker and the bake receive it.
   *
   * @param job The take.
   * @returns The composition.
   */
  export function compose(job: ITakeJob): IPlaygroundComposition {
    const found: IScene = scene(job.id);
    // `scene` asserted the composition, and `list` numbered these takes.
    return SceneTake.apply(found.composition!, found.takes[job.index]!);
  }

  /**
   * Play one take.
   *
   * @param job The take.
   * @param composition The composition selected for this take by `compose`.
   * @returns The played take, or why it did not play.
   */
  export function play(
    job: ITakeJob,
    composition: IPlaygroundComposition,
  ): IResult {
    let performance: AutoMovieMotionHumanPerformance | undefined;
    const result: ReturnType<typeof TakeCompute.take> = TakeCompute.take(
      composition,
      SCENE_FPS,
      (built: AutoMovieMotionHumanPerformance | undefined): void => {
        performance = built;
      },
    );
    return prepareAdmission(composition, result, performance)(job);
  }

  /**
   * Admit a computed take for every scene that uses its composition. Decode
   * and check the baked motion once, then attach the scene and take to each
   * verdict.
   *
   * @param composition The composition it performed, as `compose` gives it.
   * @param result What `TakeCompute.take` returned for it at `SCENE_FPS`.
   * @param performance The human performance, absent for an entity study.
   * @param encoded The take's baked bytes when the caller already encoded them,
   *   as the bake does to store the take; encoded here when absent.
   * @returns The result for each scene's take.
   */
  export function prepareAdmission(
    composition: IPlaygroundComposition,
    result: ReturnType<typeof TakeCompute.take>,
    performance: AutoMovieMotionHumanPerformance | undefined,
    encoded?: Uint8Array,
  ): (job: ITakeJob) => IResult {
    if (!("track" in result))
      return refuse(result.stack ?? result.message, result);
    const baked: ITake = BakedTake.decode(encoded ?? BakedTake.encode(result));
    if (baked.duration !== result.duration)
      return refuse("the baked duration changed");
    try {
      if (composition.entityMotion !== undefined)
        checkEntityTake(composition.entityMotion, result, baked);
      else if (composition.water !== undefined)
        checkEntityTakeSurfaces(composition, result, baked);
    } catch (error: unknown) {
      return refuse(TakeCompute.describeThrown(error, "checking the baked take"));
    }
    return (job: ITakeJob): IResult.ISuccess => {
      const found: IScene = scene(job.id);
      return {
        success: true,
        value: {
          scene: found,
          take: found.takes[job.index]!,
          composition,
          performance,
          baked,
        },
      };
    };
  }

  /** Name each scene and take that shares the failed composition. */
  function refuse(
    message: string,
    refusal?: IPlaygroundRefusal,
  ): (job: ITakeJob) => IResult.IFailure {
    return (job: ITakeJob): IResult.IFailure => ({
      success: false,
      value: null,
      errors: [{
        job,
        domain: "constraint",
        kind: "coverage",
        severity: "error",
        path: `$input.takes[${job.index}]`,
        value: job.id,
        expected: "a playable take whose baked track preserves the defined scene checks",
        reason: message,
        fix: "Correct the reported scene or playback invariant and recompute the take.",
        ...(refusal === undefined ? {} : { refusal }),
      }],
    });
  }
}

function scene(id: string): IScene {
  const found: IScene | undefined = SCENES.find(
    (candidate: IScene): boolean => candidate.id === id,
  );
  assert(found?.composition, `${id} is a listed scene with a composition`);
  assert.equal(found.refusedUntil, undefined, `${id} is marked refused`);
  return found;
}
