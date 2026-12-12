import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieResult,
  AutoMovieHumanoidBone,
  IAutoMovieComposition,
  IAutoMovieJointPose,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanSegment,
  IAutoMovieProficiency,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanBody } from "../../body/AutoMovieMotionHumanBody";
import { prepareHumanColliderMinima } from "../../internal/collider-placement/bounds/prepareHumanColliderMinima";
import { AutoMovieMotionHumanPerformance } from "../../perform/AutoMovieMotionHumanPerformance";
import type { IMotionCaptureCase } from "../internal/IMotionCaptureCase";
import { MotionBodies } from "../internal/MotionBodies";
import type { humanPolygonMan } from "../internal/humanPolygonMan";
import { requireCapturePerformance } from "./internal/requireCapturePerformance";
import { everydayVerdicts } from "./internal/everydayVerdicts";

/*
 * The shared steps of the step 2 to 5 family capture cases: a polygon man of
 * the population, one performance of a chain from quiet standing at the origin
 * heading +Z, the drawn figure, the film second of a named event, the drawn
 * instants, and the measures their verdicts read off the displayed bones (a
 * joint's clinical angle, the lowest collider of some bones, the worst margin
 * of stability over a span, a band check).
 */
export namespace FamilyCaseKit {
  /*
   * A population body prepared for a case.
   */
  export interface IBody {
    /*
     * Its population name.
     */
    id: string;

    /*
     * The polygon man drawn.
     */
    man: humanPolygonMan.IPolygonMan;

    /*
     * The body the laws read.
     */
    body: IAutoMovieMotionHumanBody;
  }

  /*
   * A population body.
   * Parameter id: Its name in `MotionBodies.SWEEP`.
   * Returns: The polygon man and its body.
   */
  export function body(id: string): IBody {
    const man: humanPolygonMan.IPolygonMan = MotionBodies.population(id);
    return {
      id,
      man,
      body: AutoMovieMotionHumanBody.create(
        man.body.skeleton,
        man.body.profile,
        man.body.anthropometry,
      ),
    };
  }

  /*
   * A performance of performers standing at their places.
   * Parameter seed: The chain seed.
   * Parameter performers: Each subject's body, floor point, heading and skill
   * level, trained when absent.
   * Parameter composition: What they do: a composition, or a chain's node.
   * Parameter props: The props, none when absent.
   * Returns: The complete performance, or a capture refusal naming its errors.
   */
  export function perform(
    seed: string,
    performers: readonly IPerformPerformersItem[],
    composition: IAutoMovieComposition,
    props: readonly IAutoMovieMotionHumanProp[] = [],
  ): IAutoMovieMotionHumanPerformance.IView {
    return requireCapturePerformance(input(seed, performers, composition, props));
  }

  /** Prepare a capture's choreography with its original outcomes. */
  export function prepare(
    seed: string,
    performers: readonly IPerformPerformersItem[],
    composition: IAutoMovieComposition,
    props: readonly IAutoMovieMotionHumanProp[] = [],
  ): ReturnType<typeof AutoMovieMotionHumanPerformance.prepare> {
    return AutoMovieMotionHumanPerformance.prepare(input(seed, performers, composition, props));
  }

  function input(
    seed: string,
    performers: readonly IPerformPerformersItem[],
    composition: IAutoMovieComposition,
    props: readonly IAutoMovieMotionHumanProp[],
  ): IAutoMovieMotionHumanPerformance.IInput {
    return {
      seed,
      performers: performers.map((p) => ({
        subject: p.subject,
        body: p.body,
        at: p.at ?? { x: 0, y: 0, z: 0 },
        yaw: p.yaw ?? 0,
        proficiency: { type: "level", level: p.level ?? "trained" },
      })),
      props: [...props],
      composition,
    };
  }

  /*
   * The drawn figure of a performer.
   * Parameter performance: The performance.
   * Parameter man: The polygon man.
   * Parameter id: The subject.
   * Returns: The figure.
   */
  export function figure(
    performance: Pick<IAutoMovieMotionHumanPerformance.IView, "pose">,
    man: Pick<humanPolygonMan.IPolygonMan, "body">,
    id: string = "a",
  ): IMotionCaptureCase.IPerformer {
    return {
      id,
      body: man.body,
      pose: performance.pose(id),
    };
  }

  /*
   * The drawn solid of a prop: its own shapes, placed where the performance
   * shows the prop at every drawn second.
   * Parameter performance: The performance.
   * Parameter prop: The prop.
   * Parameter color: Its colour.
   * Returns: The solid.
   */
  export function solid(
    performance: Pick<IAutoMovieMotionHumanPerformance.IView, "prop">,
    prop: IAutoMovieMotionHumanProp,
    color: number,
  ): IMotionCaptureCase.ISolid {
    return {
      id: prop.subject,
      color,
      shapes: prop.shapes ?? [],
      frame: performance.prop(prop.subject),
    };
  }

  /*
   * The film second of a named event of a subject's first action that has it.
   * Parameter performance: The performance.
   * Parameter name: The event.
   * Parameter subject: The subject.
   * Returns: Film seconds.
   * When no action of the subject has the event.
   */
  export function event(
    performance: IEventPerformance,
    name: string,
    subject: string = "a",
  ): number {
    for (const segment of performance.segments(subject)) {
      const found = segment.motion.events.find(
        (e: IAutoMovieMotionEvent): boolean => e.name === name,
      );
      if (found !== undefined) return segment.offset + found.time;
    }
    throw new Error(`${subject} has no event ${name}`);
  }

  /*
   * The whole performance at a fixed step, with named instants in their order.
   * Parameter performance: The performance.
   * Parameter step: Seconds between drawn instants.
   * Parameter named: Instants that must be drawn, with their captions.
   * Returns: The instants.
   */
  export function times(
    performance: Pick<IAutoMovieMotionHumanPerformance.IView, "end">,
    step: number,
    named: [number, string][],
  ): IMotionCaptureCase.ITime[] {
    const out: IMotionCaptureCase.ITime[] = named.map(([time, label]) => ({
      time,
      label,
    }));
    const count: number = Math.ceil(performance.end / step - 1e-9);
    for (let i: number = 0; i <= count; i++) {
      const time: number = Math.min(performance.end, i * step);
      if (out.every((item) => Math.abs(item.time - time) > step / 4))
        out.push({ time, label: `${time.toFixed(2)} s` });
    }
    return out.sort((a, b) => a.time - b.time);
  }

  /*
   * A joint's displayed clinical angle.
   * Parameter performance: The performance.
   * Parameter subject: The subject.
   * Parameter t: Film seconds.
   * Parameter bone: The joint.
   * Parameter axis: 0 flexion, 1 abduction, 2 twist.
   * Returns: Degrees; 0 for a joint the pose leaves neutral.
   */
  export function angle(
    performance: Pick<IAutoMovieMotionHumanPerformance.IView, "pose">,
    subject: string,
    t: number,
    bone: string,
    axis: AngleAxis = 0,
  ): number {
    const joint: IAutoMovieJointPose | undefined = performance
      .pose(subject)(t)
      .joints.find((j: IAutoMovieJointPose): boolean => j.bone === bone);
    if (joint === undefined) return 0;
    return (
      (axis === 0
        ? joint.flexion
        : axis === 1
          ? joint.abduction
          : joint.twist) ?? 0
    );
  }

  /*
   * The case of a performance its laws refused: no figure and one failing
   * `planned` verdict that names the refusal, so a refused row shows as a
   * failure rather than vanishing.
   * Parameter name: The case's name.
   * Parameter error: What the performance threw.
   * Returns: The case.
   */
  export function refused(name: string, error: unknown): IMotionCaptureCase {
    return {
      name,
      times: [{ time: 0, label: "refused" }],
      performers: [],
      verdicts: [
        {
          name: "planned",
          passed: false,
          detail: error instanceof Error ? error.message : String(error),
        },
      ],
    };
  }

  /** Keep the exact findings when a case cannot produce a display. */
  export function declined(
    name: string,
    result: Pick<IAutoMovieResult.IFailure<unknown>, "errors" | "warnings">,
  ): IMotionCaptureCase {
    return { name, times: [], performers: [], diagnostics: [...result.errors, ...(result.warnings ?? [])] };
  }

  /** Keep the performed figure and its duration when a later action refuses. */
  export function partial(
    name: string,
    result: Extract<ReturnType<typeof AutoMovieMotionHumanPerformance.prepare>, { success: false }>,
    man: humanPolygonMan.IPolygonMan,
  ): IMotionCaptureCase {
    const capture = declined(name, result);
    const end = result.value.segments("a").at(-1)?.end;
    if (end === undefined || end <= 0) return capture;
    return {
      ...capture,
      times: [{ time: 0, label: "entry" }, { time: end, label: "prepared end" }],
      performers: [figure(result.value, man)],
    };
  }

  /*
   * A performance, or when its laws refuse it, its refused case pushed in its
   * place so the remaining cases still run.
   * Parameter out: The cases so far; a refusal is appended.
   * Parameter name: The case's name.
   * Parameter run: Builds the performance.
   * Returns: The performance, or null when it was refused.
   */
  export function attempt<Performance>(
    out: IMotionCaptureCase[],
    name: string,
    run: () => Performance,
  ): Performance | null {
    // Process boundary: a case that throws is reported as that case's
    // refusal, and the remaining cases still run.
    try {
      return run();
    } catch (error) {
      out.push(refused(name, error));
      return null;
    }
  }
  /*
   * The lowest point of the colliders of the bones a test selects, at a film
   * second.
   * Parameter performance: The performance.
   * Parameter body: The body.
   * Parameter subject: The subject.
   * Parameter of: Which bones.
   * Returns: The reader of the height at a film second: world metres;
   * `Infinity` when no bone is selected.
   */
  export function prepareLowest(
    performance: IAutoMovieMotionHumanPerformance.IView,
    body: IAutoMovieMotionHumanBody,
    subject: string,
    of: (bone: string) => boolean,
  ): (t: number) => number {
    // The collider floor minimum's one owner, over the selected bones.
    const minima: ReturnType<typeof prepareHumanColliderMinima> =
      prepareHumanColliderMinima(body, [[...body.colliders.bones].filter(of)]);
    const bonesOf: ReturnType<typeof performance.bones> =
      performance.bones(subject);
    return (t: number): number => minima(bonesOf(t))[0]!;
  }

  /*
   * The worst dynamic margin of stability over a span, on the 24 Hz grid.
   * Parameter performance: The performance.
   * Parameter subject: The subject.
   * Parameter body: The body.
   * Parameter start: Film seconds.
   * Parameter end: Film seconds.
   * Returns: The least margin, metres, and its second.
   */
  export function stability(
    performance: IAutoMovieMotionHumanPerformance.IView,
    subject: string,
    body: IAutoMovieMotionHumanBody,
    start: number,
    end: number,
  ): IStabilityWorst {
    let worst: IStabilityWorst = { value: Infinity, time: start };
    const margin: ReturnType<typeof everydayVerdicts.prepareStability> =
      everydayVerdicts.prepareStability(performance, subject, body);
    for (let t: number = start; t <= end + 1e-9; t += 1 / 24) {
      const clamped: number = Math.min(
        performance.end - 1 / 120,
        Math.max(1 / 120, t),
      );
      const value: number = margin(clamped);
      if (value < worst.value) worst = { value, time: clamped };
    }
    return worst;
  }

  /*
   * A verdict that a value lies in a band.
   * Parameter name: The check.
   * Parameter value: The measure.
   * Parameter lo: The least allowed.
   * Parameter hi: The most allowed.
   * Parameter unit: `mm` (metres shown in millimetres), `deg` or `s`.
   * Returns: The verdict.
   */
  export function band(
    name: string,
    value: number,
    lo: number,
    hi: number,
    unit: BandUnit,
  ): IMotionCaptureCase.IVerdict {
    function show(v: number): string {
      return unit === "mm"
        ? `${(v * 1000).toFixed(1)} mm`
        : unit === "deg"
          ? `${v.toFixed(2)} deg`
          : `${v.toFixed(3)} s`;
    }
    return {
      name,
      passed: value >= lo && value <= hi,
      detail: `${show(value)} (band ${show(lo)} to ${show(hi)})`,
    };
  }

  /*
   * The greatest distance of a bone's joint from a point over a span, on the 24
   * Hz grid.
   * Parameter performance: The performance.
   * Parameter subject: The subject.
   * Parameter bone: The bone.
   * Parameter point: The world point at a film second.
   * Parameter start: Film seconds.
   * Parameter end: Film seconds.
   * Returns: Metres.
   */
  export function drift(
    performance: Pick<IAutoMovieMotionHumanPerformance.IView, "bones">,
    subject: string,
    bone: AutoMovieHumanoidBone,
    point: (t: number) => IAutoMovieVector3,
    start: number,
    end: number,
  ): number {
    let worst: number = 0;
    const bones: ReturnType<typeof performance.bones> =
      performance.bones(subject);
    const index: number = AutoMovieEngineBoneIndex[bone];
    for (let t: number = start; t <= end + 1e-9; t += 1 / 24) {
      const joint: IAutoMovieVector3 = bones(t)[index]!.worldPosition;
      const goal: IAutoMovieVector3 = point(t);
      worst = Math.max(
        worst,
        AutoMovieEngineVector3.length(
          AutoMovieEngineVector3.subtract(joint, goal),
        ),
      );
    }
    return worst;
  }
}

/*
 * The part of a segment its events are read from.
 */
interface IEventSegment {
  /*
   * Its name, for a refusal.
   */
  name: IAutoMovieMotionHumanSegment["name"];

  /*
   * Film second of the motion's time zero.
   */
  offset: IAutoMovieMotionHumanSegment["offset"];

  /*
   * Its events and end.
   */
  motion: Pick<IAutoMovieMotionHumanSegment["motion"], "events" | "end">;
}
/*
 * A performance's segments, all an event reader reads.
 */
interface IEventPerformance {
  /*
   * A subject's segments in order.
   */
  segments(subject: string): readonly IEventSegment[];
}

/*
 * The alternatives of `BandUnit`'s site.
 */
type BandUnit = "mm" | "deg" | "s";

/*
 * The record of `IStabilityWorst`'s site.
 */
type IStabilityWorst = { value: number; time: number };

/*
 * The alternatives of `AngleAxis`'s site.
 */
type AngleAxis = 0 | 1 | 2;

/*
 * The record of `IPerformPerformersItem`'s site.
 */
type IPerformPerformersItem = {
  subject: string;
  body: IAutoMovieMotionHumanBody;
  at?: IAutoMovieVector3;
  yaw?: number;
  /* The skill level; trained when absent. */
  level?: IAutoMovieProficiency.Level;
};
