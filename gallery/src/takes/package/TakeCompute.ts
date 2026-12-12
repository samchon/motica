import { AutoMovieHumanCanonicalBody } from "@automovie/human";
import type {
  IAutoMovieAffordance,
  IAutoMovieError,
  IAutoMovieHumanCanonicalBody,
  IAutoMovieModelPart,
  IAutoMovieMotionHumanSegment,
  IAutoMovieMotionHumanVerdicts,
  IAutoMoviePose,
  IAutoMovieRigidTransform,
  IAutoMovieResult,
} from "@automovie/interface";
import {
  type AutoMovieMotionHumanPerformance,
  AutoMovieMotionHumanVerdicts,
} from "@automovie/motions";
import { AutoMovieRenderFrameGrid } from "@automovie/render";

import { ArchetypeRegistry } from "../../archetypes/ArchetypeRegistry";
import { PlaygroundBodies } from "../../playground/package/PlaygroundBodies";
import { PlaygroundConstraintRefusal } from "../../playground/package/PlaygroundConstraintRefusal";
import { PlaygroundPerformance } from "../../playground/package/PlaygroundPerformance";
import { playgroundRefusal } from "../../playground/package/playgroundRefusal";
import { playgroundWaterLaw } from "../../playground/package/playgroundWaterLaw";
import type { IPlaygroundComposition } from "../../playground/structures/IPlaygroundComposition";
import type { IPlaygroundRefusal } from "../../playground/structures/IPlaygroundRefusal";
import type { IPlaygroundTimeline } from "../../playground/structures/IPlaygroundTimeline";
import type { IPlaygroundVerdicts } from "../../playground/structures/IPlaygroundVerdicts";
import { SceneTrack } from "../../scenes/SceneTrack";
import { SceneArchetype } from "../../scenes/package/SceneArchetype";
import type { ITake } from "../structures/ITake";
import type { ITakeRequest } from "../structures/ITakeRequest";
import type { ITakeResponse } from "../structures/ITakeResponse";
import { prepareTakeTextiles } from "./prepareTakeTextiles";
import { takeEntityMotion } from "./takeEntityMotion";

/**
 * What the take worker computes with the packages: a composition's take and its
 * verdicts. The scene views, the playground and the build's bake reach the
 * packages only through here, so a scene shows the performance the playground
 * shows for the same composition.
 *
 * Nothing here touches the page or the worker's scope, so a Node test calls it
 * directly.
 */
export namespace TakeCompute {
  /** The entry name of a prop's frame in a track. */
  export const PROP: string = "frame";

  /** Each body's rest bones and track order, read once per worker. */
  const rests: Map<string, IRestDisplay> =
    new Map();

  /**
   * An optional observation of the build, frame and packing stages of this
   * take. The human performance is available for character compositions.
   */
  export type Observe = (
    performance: AutoMovieMotionHumanPerformance | undefined,
    preparationMs: number,
    samplingMs: number,
    packingMs: number,
  ) => void;

  /** Reuse a prepared performance and its findings on a later verdict request. */
  export type Retain = (
    performance: AutoMovieMotionHumanPerformance,
    warnings: readonly IAutoMovieError[],
  ) => void;

  /** The drawable value of a successfully sampled preview remains refused. */
  interface IRefusedTake {
    refusal: IPlaygroundRefusal;
    value: ITake | null;
  }

  /**
   * The browser worker's last performance, held for a verdict request on the
   * same composition. Build-time callers already receive a performance through
   * their observer and do not retain it between takes.
   */
  let last: IRetainedPerformance | null = null;

  /**
   * Answer one request.
   *
   * @param request The request.
   * @returns The answer, and the buffers to transfer with it.
   */
  export function answer(request: ITakeRequest): ITransferableTake {
    try {
      if (request.kind === "verdicts") {
        return {
          response: { kind: "verdicts", id: request.id, verdicts: verdicts(request.composition) },
          transfer: [],
        };
      }
      last = null;
      const made: ITake | IRefusedTake = compute(
        request.composition,
        request.fps,
        request.preview === true,
        undefined,
        (performance, warnings): void => {
          last = {
            key: JSON.stringify(request.composition),
            result: { success: true, value: performance, warnings },
          };
        },
      );
      return "track" in made
        ? {
            response: { kind: "take", id: request.id, take: made },
            transfer: [made.track.values.buffer as ArrayBuffer],
          }
        : {
            response: { kind: "refusal", id: request.id, ...made },
            transfer: made.value === null ? [] : [made.value.track.values.buffer as ArrayBuffer],
          };
    } catch (error) {
      return {
        response: {
          kind: "error",
          id: request.id,
          message: describeThrown(error, `handling the ${request.kind} request`),
        },
        transfer: [],
      };
    }
  }

  /** Describe a thrown value with the operation that received it. */
  export function describeThrown(error: unknown, operation: string): string {
    if (ArchetypeRegistry.isArchetypeError(error))
      return ArchetypeRegistry.describeError(error);
    if (error instanceof Error) return error.message;
    let detail: string;
    try {
      detail = String(error).split(/\r?\n/u, 1)[0]!;
    } catch {
      detail = "the value has no text representation";
    }
    return `A non-Error ${typeof error} was thrown while ${operation}: ${detail}`;
  }

  /**
   * Compute a composition's take: plan it, then pose every figure and place
   * every prop at each frame of the rate and at the exact end.
   *
   * Planning costs seconds and each pose tens of milliseconds, which is why
   * this runs in a worker and the rate is a parameter.
   *
   * @param composition The composition.
   * @param fps Frames a second of the track.
   * @param observe An optional local measurement of the built performance and
   *   of the stages that produced and packed its frame samples.
   * @param retain An optional consumer that will read the completed human
   *   performance again, such as a subsequent browser verdict request.
   * @returns The take, or the refusal the packages gave while planning it or
   *   posing a frame.
   */
  export function take(
    composition: IPlaygroundComposition,
    fps: number,
    observe?: Observe,
    retain?: Retain,
  ): ITake | IPlaygroundRefusal {
    const result = compute(composition, fps, false, observe, retain);
    return "track" in result ? result : result.refusal;
  }

  /** Compute one film, admitting a refused value only for the browser preview. */
  function compute(
    composition: IPlaygroundComposition,
    fps: number,
    preview: boolean,
    observe?: Observe,
    retain?: Retain,
  ): ITake | IRefusedTake {
    if (composition.entityMotion !== undefined) {
      try {
        const entity = takeEntityMotion(
          composition,
          composition.entityMotion,
          fps,
          PROP,
          preview,
          observe === undefined
            ? undefined
            : (prepared, sampled, packed): void => observe(undefined, prepared, sampled, packed),
        );
        if (!entity.success)
          return {
            refusal: playgroundRefusal(entity.errors, entity.warnings),
            value: entity.value,
          };
        return entity.value;
      } catch (error: unknown) {
        return { refusal: refusal(error, "preparing or sampling the entity take"), value: null };
      }
    }
    const frames: SceneTrack.IPlacement[][][] = [];

    // A law may refuse while a frame is posed as well as while the chain is
    // planned; both are the composition's refusal.
    const started: number = observe === undefined ? 0 : performance.now();
    let prepared: number = 0;
    let sampling: boolean = false;
    const errors: IAutoMovieError[] = [];
    const warnings: IAutoMovieError[] = [];
    const waterTimes: number[] = [];
    const sampleErrors: IAutoMovieError[] = [];
    const sampleWarnings: IAutoMovieError[] = [];
    const refuse = (): IRefusedTake => ({
      refusal: playgroundRefusal([...errors, ...sampleErrors], [...warnings, ...sampleWarnings]),
      value: null,
    });
    const sample: PlaygroundConstraintRefusal.ObserveSample =
      PlaygroundConstraintRefusal.prepareSampleObserver(sampleErrors, sampleWarnings);
    try {
      const waterSetup = playgroundWaterLaw.oceans(composition);
      warnings.push(...(waterSetup.warnings ?? []));
      if (!waterSetup.success) {
        errors.push(...waterSetup.errors);
        if (!preview) return refuse();
      }
      const oceans = waterSetup.value;
      const result = PlaygroundPerformance.prepare(
        composition,
        oceans,
        sample,
      );
      warnings.push(...(result.warnings ?? []));
      const preparationWarnings: number = warnings.length;
      if (!result.success) {
        errors.push(...result.errors);
        if (!preview) return refuse();
      }
      const built = result.value;
      if (observe !== undefined) prepared = performance.now();
      const duration: number = built.performance.end;
      const objects: IPlaygroundComposition.IObject[] = (composition.objects ?? []).filter(
        (object: IPlaygroundComposition.IObject): boolean => built.models.has(object.subject),
      );
      const textileSetup = built.textiles === undefined
        ? undefined
        : prepareTakeTextiles(built, objects);
      for (const finding of textileSetup?.warnings ?? [])
        if (!warnings.includes(finding)) warnings.push(finding);
      if (textileSetup !== undefined && !textileSetup.success) {
        for (const finding of textileSetup.errors)
          if (!errors.includes(finding)) errors.push(finding);
        if (!preview) return refuse();
      }
      const textiles = textileSetup?.value;
      if (errors.length > 0 && objects.length === 0 && built.figures.length === 0)
        return refuse();
      const readers: ((seconds: number) => SceneTrack.IPlacement[])[] =
        objects.map(propReader(built.performance, built.models, sample));
      const lastFrame: number = AutoMovieRenderFrameGrid.last(duration, fps);
      // Each body's rest bones and carrier offsets are the same at every
      // frame, so they are prepared once per figure.
      const displays: IAutoMovieHumanCanonicalBody.IDisplay[] =
        built.figures.map(
          (
            figure: PlaygroundPerformance.IFigure,
          ): IAutoMovieHumanCanonicalBody.IDisplay =>
            AutoMovieHumanCanonicalBody.prepareDisplay(figure.canonical),
        );
      const poses: ((t: number) => IAutoMoviePose)[] = built.figures.map(
        (figure: PlaygroundPerformance.IFigure): ((t: number) => IAutoMoviePose) =>
          built.performance.pose(figure.subject),
      );
      sampling = true;
      for (let k: number = 0; k <= lastFrame; k++) {
        const seconds: number = AutoMovieRenderFrameGrid.time(k, duration, fps);
        textiles?.sample(seconds);
        if (oceans.size > 0) waterTimes.push(seconds);
        frames.push([
          ...built.figures.map(
            (
              _figure: PlaygroundPerformance.IFigure,
              index: number,
            ): SceneTrack.IPlacement[] =>
              displays[index]!.posed(poses[index]!(seconds)),
          ),

          ...readers.map(
            (
              read: (seconds: number) => SceneTrack.IPlacement[],
            ): SceneTrack.IPlacement[] => read(seconds),
          ),
        ]);
      }
      const props = objects.map(({ subject }) => subject);
      const orders: string[][] = [
        ...built.figures.map((figure) => rest(figure).order),
        ...frames[0]!.slice(built.figures.length).map((group) => group.map(({ bone }) => bone)),
      ];
      const packStarted = observe === undefined ? 0 : performance.now();
      const packed = SceneTrack.encode(frames, orders, {
        subjects: [...built.figures.map(({ subject }) => subject), ...props],
        time: (frame) => AutoMovieRenderFrameGrid.time(frame, duration, fps),
      });
      const packedMs = observe === undefined ? 0 : performance.now() - packStarted;
      if (!packed.success) errors.push(...packed.errors);
      if (packed.value === null || (!preview && !packed.success)) return refuse();
      const { frames: count, values } = packed.value;
      const end = AutoMovieRenderFrameGrid.time(count - 1, duration, fps);
      const times = packed.success ? waterTimes : waterTimes.slice(0, count);
      const water: ITake.IWater[] = [];
      for (const { law, object, surface } of oceans.values()) {
        const model = built.models.get(object.subject);
        if (model === undefined) continue;
        const preparedWater = playgroundWaterLaw(law, object, duration, undefined, surface, model);
        warnings.push(...(preparedWater.warnings ?? []));
        if (!preparedWater.success) {
          errors.push(...preparedWater.errors);
          if (!preview) return refuse();
        }
        if (preparedWater.value === null) continue;
        const sampledWater = preparedWater.value(times);
        warnings.push(...(sampledWater.warnings ?? []));
        if (!sampledWater.success) {
          errors.push(...sampledWater.errors);
          if (!preview) return refuse();
        }
        water.push(sampledWater.value);
      }
      if (!preview && sampleErrors.length > 0) return refuse();
      const sampled: number = observe === undefined ? 0 : performance.now();
      // Only the fitted costume pieces need their wearer's measure on the client.
      const fitted: Set<string> = new Set(
        objects.filter(SceneArchetype.fits).map(({ worn }) => worn.subject),
      );
      const figures: ITake.IFigure[] = built.figures.map(
        (figure: PlaygroundPerformance.IFigure): ITake.IFigure => ({
          subject: figure.subject,
          body: figure.body,
          bones: rest(figure).bones,
          ...(fitted.has(figure.subject)
            ? { measure: PlaygroundBodies.get(figure.body).body.measure }
            : {}),
        }),
      );
      observe?.(
        built.performance,
        prepared - started,
        sampled - prepared - packedMs,
        performance.now() - sampled + packedMs,
      );
      const take: ITake = {
        duration: end,
        track: { fps, frames: count, duration: end, orders, values },
        reflection: [...AutoMovieHumanCanonicalBody.REFLECTION],
        figures,
        props,
        ...(water.length === 0 ? {} : { water }),
        ...(textiles === undefined ? {} : { textiles: packed.success ? textiles.tracks
          : textiles.tracks.map((track) => ({ ...track, frames: track.frames.slice(0, count) })) }),
        timeline: timeline(built.performance, built.figures, packed.success ? undefined : end),
        ...(warnings.length === 0 && sampleWarnings.length === 0
          ? {} : { warnings: [...warnings, ...sampleWarnings] }),
      };
      if (errors.length !== 0 || sampleErrors.length !== 0) return { ...refuse(), value: take };
      retain?.(built.performance, warnings.slice(0, preparationWarnings));
      return take;
    } catch (error) {
      const failure = refusal(error, sampling ? "sampling the human take" : "preparing the human take");
      const prior = errors.length === 0 && sampleErrors.length === 0 ? undefined : refuse().refusal;
      const findings = [...warnings, ...sampleWarnings, ...(failure.warnings ?? [])];
      return {
        refusal: {
          ...(prior === undefined ? failure : {
            ...prior,
            message: `${prior.message}\n${failure.message}`,
            errors: [...(prior.errors ?? []), ...(failure.errors ?? [])],
          }),
          ...(findings.length === 0 ? {} : { warnings: findings }),
        },
        value: null,
      };
    }
  }

  /**
   * Read a prop's world frame and the local frames of the parts its native
   * articulation moves. The performance keeps each degree's last written value
   * at the end, so props with no written state need no part tracks.
   */
  function propReader(
    performance: AutoMovieMotionHumanPerformance,
    models: ReadonlyMap<string, SceneArchetype.Model>,
    observe: PlaygroundConstraintRefusal.ObserveSample,
  ): (
    object: IPlaygroundComposition.IObject,
  ) => (seconds: number) => SceneTrack.IPlacement[] {
    return (object: IPlaygroundComposition.IObject) => {
      const subject: string = object.subject;
      const propAt: (t: number) => IAutoMovieRigidTransform =
        performance.prop(subject);
      const stateAt: (t: number) => Record<string, number> =
        performance.state(subject);
      const driven: boolean =
        Object.keys(stateAt(performance.end)).length !== 0;
      const model: SceneArchetype.Model | null = driven
        ? models.get(subject) ?? null
        : null;
      const moving: Set<string> = new Set(
        model?.affordances.flatMap(
          (affordance: IAutoMovieAffordance): readonly string[] =>
            affordance.parts ?? [],
        ) ?? [],
      );
      let previous: string | undefined;
      let parts: SceneTrack.IPlacement[] = [];
      return (seconds: number): SceneTrack.IPlacement[] => {
        const frame: IAutoMovieRigidTransform = propAt(seconds);
        if (model !== null && moving.size !== 0) {
          const state: Record<string, number> = stateAt(seconds);
          const key: string = JSON.stringify(state);
          if (key !== previous) {
            const sampled = Object.keys(state).length === 0 ? undefined : model.articulate(state);
            if (sampled !== undefined) {
              for (const warning of sampled.warnings ?? [])
                observe(PlaygroundConstraintRefusal.sampled(warning, subject, seconds, frame.position));
              if (!sampled.success)
                for (const error of sampled.errors)
                  observe(PlaygroundConstraintRefusal.sampled(error, subject, seconds, frame.position));
            }
            const posed: SceneArchetype.Model = sampled?.value ?? model;
            parts = posed.parts
              .filter((part: IAutoMovieModelPart): boolean =>
                moving.has(part.id),
              )
              .map((part: IAutoMovieModelPart): SceneTrack.IPlacement => {
                const transform: IAutoMovieModelPart["transform"] =
                  part.transform;
                return {
                  bone: SceneTrack.PROP_PART + part.id,
                  position: transform?.translation ?? { x: 0, y: 0, z: 0 },
                  rotation: transform?.rotation ?? { x: 0, y: 0, z: 0, w: 1 },
                };
              });
            previous = key;
          }
        }
        return [
          {
            bone: PROP,
            position: { ...frame.position },
            rotation: { ...frame.rotation },
          },
          ...parts,
        ];
      };
    };
  }

  /**
   * Read the physical verdicts for a composition.
   *
   * The inspection samples the whole film.
   *
   * @param composition The composition, built again unless the browser worker
   *   already holds it for this request.
   * @returns The report and findings. A refused preparation can retain the
   *   report for its admitted performers.
   */
  export function verdicts(
    composition: IPlaygroundComposition,
  ): IAutoMovieResult<IPlaygroundVerdicts, IAutoMovieError, IPlaygroundVerdicts | null> {
    const key: string = JSON.stringify(composition);
    if (last?.key !== key) {
      last = null;
      const prepared = PlaygroundPerformance.prepare(composition);
      const performance: AutoMovieMotionHumanPerformance = prepared.value.performance;
      if (!prepared.success && performance.performers.length === 0)
        return { ...prepared, value: null };
      last = { key, result: { ...prepared, value: performance } };
    }
    const prepared: IRetainedPerformance["result"] = last.result;
    const report: IAutoMovieMotionHumanVerdicts.IReport =
      AutoMovieMotionHumanVerdicts.read(prepared.value);
    const errors: readonly IAutoMovieError[] = prepared.success
      ? report.errors ?? []
      : [...prepared.errors, ...(report.errors ?? [])];
    const value: IPlaygroundVerdicts = {
      clean: report.clean && errors.length === 0,
      text: !prepared.success && report.clean
        ? "Physical bounds read for the admitted performers."
        : AutoMovieMotionHumanVerdicts.describe(report),
      findings: report.findings.map(
        (
          finding: IAutoMovieMotionHumanVerdicts.IFinding,
        ): IPlaygroundVerdicts.IFinding => ({
          ...finding,
          seconds: finding.time,
        }),
      ),
      ...(report.errors === undefined ? {} : { errors: report.errors }),
    };
    const warnings: readonly IAutoMovieError[] | undefined = prepared.warnings;
    return errors.length === 0
      ? { success: true, value, warnings }
      : { success: false, value, errors, warnings };
  }

  /** A figure's rest bones and the order its placements come in. */
  function rest(figure: PlaygroundPerformance.IFigure): IRestDisplay {
    const known:
      | IRestDisplay
      | undefined = rests.get(figure.body);
    if (known !== undefined) return known;
    const display: ReturnType<typeof AutoMovieHumanCanonicalBody.display> =
      AutoMovieHumanCanonicalBody.display(figure.canonical);
    const made: IRestDisplay = {
      bones: display.bones,
      order: display.posed.map((p: Pick<SceneTrack.IPlacement, "bone">): string => p.bone),
    };
    rests.set(figure.body, made);
    return made;
  }

  /** Convert a failed preparation or structural exception to an editor refusal. */
  function refusal(error: unknown, operation: string): IPlaygroundRefusal {
    if (ArchetypeRegistry.isArchetypeError(error)) return playgroundRefusal([error]);
    return {
      kind: "error",
      message: describeThrown(error, operation),
      performer: "",
      act: "",
      instance: 0,
      axis: "",
      value: null,
      feasible: null,
      alternatives: [],
      fix: "",
      ...(error instanceof Error && error.stack !== undefined
        ? { stack: error.stack }
        : {}),
    };
  }

  /**
   * The placed actions of every performer, with each action's named instants
   * inside its span.
   */
  function timeline(
    performance: AutoMovieMotionHumanPerformance,
    figures: readonly PlaygroundPerformance.IFigure[],
    end?: number,
  ): IPlaygroundTimeline {
    function span(
      segment: IAutoMovieMotionHumanSegment,
      overlay: boolean,
    ): IPlaygroundTimeline.ISpan {
      return {
        name: segment.name,
        id: segment.id,
        from: segment.entryTime,
        to: end === undefined ? segment.end : Math.min(segment.end, end),
        overlay,
        events: segment.motion.events
          .map(
            (event): IPlaygroundTimeline.IEvent => ({
              name: event.name,
              seconds: segment.offset + event.time,
            }),
          )
          .filter(
            (event: IPlaygroundTimeline.IEvent): boolean =>
              event.seconds >= segment.entryTime - 1e-9 &&
              event.seconds <= segment.end + 1e-9 &&
              (end === undefined || event.seconds <= end),
          ),
      };
    }

    // `overlays` exists only on releases whose chain has `over`.
    const overlays:
      | ((subject: string) => readonly IAutoMovieMotionHumanSegment[])
      | undefined = (
      performance as unknown as IOverlayReader
    ).overlays;
    return {
      duration: end ?? performance.end,
      tracks: figures.map(
        (
          performer: PlaygroundPerformance.IFigure,
        ): IPlaygroundTimeline.ITrack => ({
          subject: performer.subject,
          spans: [
            ...performance
              .segments(performer.subject)
              .map(
                (s: IAutoMovieMotionHumanSegment): IPlaygroundTimeline.ISpan =>
                  span(s, false),
              ),
            ...(overlays === undefined
              ? []
              : overlays
                  .call(performance, performer.subject)
                  .map(
                    (
                      s: IAutoMovieMotionHumanSegment,
                    ): IPlaygroundTimeline.ISpan => span(s, true),
                  )),
          ].filter(({ from }) => end === undefined || from <= end),
        }),
      ),
    };
  }

  interface IRestDisplay {
    bones: ITake.IFigure["bones"];
    order: string[];
  }

  interface IRetainedPerformance {
    key: string;
    result: IAutoMovieResult<AutoMovieMotionHumanPerformance, IAutoMovieError>;
  }

  interface ITransferableTake {
    response: ITakeResponse;
    transfer: ArrayBuffer[];
  }

  interface IOverlayReader {
    overlays?: (subject: string) => readonly IAutoMovieMotionHumanSegment[];
  }
}
