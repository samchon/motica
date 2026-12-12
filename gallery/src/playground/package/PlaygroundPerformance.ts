import type {
  IAutoMovieHumanCanonicalBody,
  IAutoMovieError,
  IAutoMovieMotionHumanPerformance,
  IAutoMovieResult,
  IAutoMovieScheduleCue,
} from "@automovie/interface";
import { AutoMovieMotionHumanPerformance } from "@automovie/motions";

import type { SceneArchetype } from "../../scenes/package/SceneArchetype";
import type { IPlaygroundComposition } from "../structures/IPlaygroundComposition";
import { PlaygroundBodies } from "./PlaygroundBodies";
import { PlaygroundChain } from "./PlaygroundChain";
import { PlaygroundObjects } from "./PlaygroundObjects";
import { PlaygroundConstraintRefusal } from "./PlaygroundConstraintRefusal";
import { playgroundObjectInstants } from "./playgroundObjectInstants";
import { playgroundWaterLaw } from "./playgroundWaterLaw";

/**
 * Builds the `AutoMovieMotionHumanPerformance` of a composition, which
 * `TakeCompute` calls in the take worker for the playground and every scene
 * alike, so a scene is the performance the playground shows for the same
 * composition.
 */
export namespace PlaygroundPerformance {
  /** One performer to draw. */
  export interface IFigure {
    /** The performer's subject id, which names the figure in the scene. */
    subject: string;

    /** The id of the performer's body among the site's bodies. */
    body: string;

    /** The performer's canonical body. */
    canonical: IAutoMovieHumanCanonicalBody.IBody;
  }

  /** A built performance and what drawing it needs. */
  export interface IBuilt {
    /** The performance. */
    performance: AutoMovieMotionHumanPerformance;

    /** Each performer's body, in the composition's order. */
    figures: IFigure[];

    /** The models admitted when placing the props. */
    models: ReadonlyMap<string, SceneArchetype.Model>;

    /** The native soft domains admitted with the placed props. */
    textiles?: NonNullable<IAutoMovieMotionHumanPerformance.IInput["props"]>;
  }

  /** Prepare a composition and expose the SDK's located result before sampling. */
  export function prepare(
    composition: IPlaygroundComposition,
    oceans?: ReadonlyMap<string, playgroundWaterLaw.IPlacedOcean>,
    observe?: PlaygroundConstraintRefusal.ObserveSample,
  ): IAutoMovieResult<IBuilt, IAutoMovieError> {
    if (oceans !== undefined) return prepareWithWater(composition, oceans, observe);
    const prepared = playgroundWaterLaw.oceans(composition);
    const performance = prepareWithWater(composition, prepared.value, observe);
    const warnings = [...(prepared.warnings ?? []), ...(performance.warnings ?? [])];
    if (prepared.success) return { ...performance, warnings };
    return {
      success: false,
      value: performance.value,
      errors: [...prepared.errors, ...(performance.success ? [] : performance.errors)],
      warnings,
    };
  }

  /** Prepare actions after placing the admitted water fields. */
  function prepareWithWater(
    composition: IPlaygroundComposition,
    oceans: ReadonlyMap<string, playgroundWaterLaw.IPlacedOcean>,
    observe: PlaygroundConstraintRefusal.ObserveSample | undefined,
  ): IAutoMovieResult<IBuilt, IAutoMovieError> {
    const unavailable = new Set<string>();
    const errors: IAutoMovieError[] = [];
    for (const { subject, body } of composition.performers)
      if (!PlaygroundBodies.has(body)) {
        unavailable.add(subject);
        errors.push(PlaygroundConstraintRefusal.finding(
          subject, "performers.body", body,
          `No installed playground body is named ${body}.`,
          "Pick an installed playground body for this performer.",
        ));
      }
    const result = prepareAtInstants(unavailable.size === 0 ? composition : {
      ...composition,
      performers: composition.performers.filter(({ subject }) => !unavailable.has(subject)),
      mutuals: composition.mutuals.filter(({ cast }) => Object.values(cast).every((subject) => !unavailable.has(subject))),
    }, oceans, observe);
    if (errors.length === 0) return result;
    return {
      success: false,
      value: result.value,
      errors: [...errors, ...(result.success ? [] : result.errors)],
      ...(result.warnings === undefined ? {} : { warnings: result.warnings }),
    };
  }

  /** Finish cue-dependent placements before constructing the displayed performance. */
  function prepareAtInstants(
    composition: IPlaygroundComposition,
    oceans: ReadonlyMap<string, playgroundWaterLaw.IPlacedOcean>,
    observe: PlaygroundConstraintRefusal.ObserveSample | undefined,
  ): IAutoMovieResult<IBuilt, IAutoMovieError> {
    if (!playgroundObjectInstants.waiting(composition)) return once(composition, oceans, observe);
    const checked = playgroundObjectInstants.check(composition);
    let scene: IPlaygroundComposition = composition;
    const errors: IAutoMovieError[] = [...checked.errors];
    const warnings: IAutoMovieError[] = [];
    for (;;) {
      const probe = playgroundObjectInstants.held(scene, checked);
      if (probe === null) break;
      const held = once(probe, oceans, undefined, true);
      const placed = playgroundObjectInstants.placed(scene, held.value.performance, checked.blocked);
      scene = placed.value.composition;
      warnings.push(...(placed.warnings ?? []));
      if (placed.success) break;
      if (placed.value.resolved === 0) {
        errors.push(...placed.errors);
        break;
      }
    }
    const performed = once(playgroundObjectInstants.prefix(scene), oceans, observe, errors.length === 0 ? undefined : true);
    warnings.push(...(performed.warnings ?? []));
    return performed.success && errors.length === 0 ? { ...performed, warnings } : {
      success: false,
      value: performed.value,
      errors: [...errors, ...(performed.success ? [] : performed.errors)],
      warnings,
    };
  }

  /*
   * Build a composition whose objects wait on no unplaced instant, or hold
   * while they do.
   */
  function once(
    composition: IPlaygroundComposition,
    oceans: ReadonlyMap<string, playgroundWaterLaw.IPlacedOcean>,
    observe?: PlaygroundConstraintRefusal.ObserveSample,
    hold?: true,
  ): IAutoMovieResult<IBuilt, IAutoMovieError> {
    const gaits: Record<string, IPlaygroundComposition.ICue[]> = {};
    const staged = PlaygroundObjects.props(
      composition.objects ?? [],
      composition.performers,
      gaits,
      oceans,
      observe,
    );
    const { props, models } = staged.value;
    const node = PlaygroundChain.build(composition, models, hold);
    const figures: IFigure[] = [];
    const input: IAutoMovieMotionHumanPerformance.IInput = {
      seed: composition.seed,
      performers: composition.performers.map(
        (
          performer: IPlaygroundComposition.IPerformer,
        ): IAutoMovieMotionHumanPerformance.IInput["performers"][number] => {
          const prepared: PlaygroundBodies.IPrepared = PlaygroundBodies.get(
            performer.body,
          );
          figures.push({
            subject: performer.subject,
            body: performer.body,
            canonical: prepared.canonical,
          });
          return {
            subject: performer.subject,
            body: prepared.body,
            at: { x: performer.x, y: performer.y ?? 0, z: performer.z },
            yaw: performer.yaw,
            proficiency: { type: "level", level: performer.proficiency },
          };
        },
      ),
      composition: node.value,
      ...(composition.forces === undefined
        ? {}
        : { forces: composition.forces }),
    };

    // The authored cue tracks and each ridden animal's own gait track reach the performance as one set of tracks.
    const cues: Record<string, readonly IAutoMovieScheduleCue[]> =
      Object.fromEntries(
        Object.entries({ ...composition.cues, ...gaits }).map(
          ([id, track]) => [
            id,
            track.map(({ name, seconds }) => ({ name, time: seconds })),
          ],
        ),
      );
    const full: IAutoMovieMotionHumanPerformance.IInput = {
      ...input,
      ...(props === undefined || props.length === 0 ? {} : { props }),
      ...(Object.keys(cues).length === 0 ? {} : { cues }),
    };
    const result: ReturnType<typeof AutoMovieMotionHumanPerformance.prepare> =
      AutoMovieMotionHumanPerformance.prepare(full);
    const textiles = props?.filter((prop) => prop.soft !== undefined) ?? [];
    const value: IBuilt = {
      performance: result.value,
      figures,
      models,
      ...(textiles.length === 0 ? {} : { textiles }),
    };
    const warnings = [...(staged.warnings ?? []), ...(node.warnings ?? []), ...(result.warnings ?? [])];
    if (staged.success && node.success && result.success) return { success: true, value, warnings };
    return {
      success: false,
      value,
      errors: [
        ...(staged.success ? [] : staged.errors),
        ...(node.success ? [] : node.errors),
        ...(result.success ? [] : result.errors),
      ],
      warnings,
    };
  }
}
