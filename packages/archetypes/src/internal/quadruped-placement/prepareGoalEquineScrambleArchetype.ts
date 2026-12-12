import {
  AutoMovieEngineKeyframeSearch,
  AutoMovieEngineMotionSampling,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieArchetypeError,
  IAutoMovieQuaternion,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieArchetypeEquineScramble } from "../../animals/AutoMovieArchetypeEquineScramble";
import type { AutoMovieArchetypeQuadrupedFooting } from "../../animals/AutoMovieArchetypeQuadrupedFooting";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { EquineFootworkLimbGoal } from "../equine-footing/EquineFootworkLimbGoal";
import type { EquineScrambleReadLanding } from "./EquineScrambleReadLanding";
import type { IEquineScrambleBound } from "./IEquineScrambleBound";
import type { IEquineScramblePath } from "./IEquineScramblePath";
import type { IEquineScrambleSpan } from "./IEquineScrambleSpan";
import type { IQuadrupedRidePoseGoal } from "./IQuadrupedRidePoseGoal";

/**
 * A hoof's goal while the horse scrambles: standing on its world foothold, or
 * swinging between two, raised clear of the face.
 */
export function prepareGoalEquineScrambleArchetype(
  windows: readonly AutoMovieArchetypeEquineScramble.IWindow[],
  fore: boolean,
  neutral: IAutoMovieVector3,
  attachment: IAutoMovieVector3,
  footing: AutoMovieArchetypeQuadrupedFooting.IPlan | undefined,
  fixedFooting: boolean = false,
): EquineFootworkLimbGoal {
  const { share }: AutoMovieEngineMotionSampling.IMinimumJerk =
    AutoMovieEngineMotionSampling.prepareMinimumJerk();
  const length: number = attachment.y - neutral.y;
  if (windows.length === 0 || footing === undefined)
    return (_t, value): ReturnType<EquineFootworkLimbGoal> => ({ success: true, value });
  const ground: AutoMovieArchetypeQuadrupedFooting.IPlan = footing;
  const height: number = (fore ? AutoMovieArchetypeEquineScramble.REACH : AutoMovieArchetypeEquineScramble.PUSH) * length;
  const spans: readonly IEquineScrambleSpan[] = windows.map(
    (window: AutoMovieArchetypeEquineScramble.IWindow): IEquineScrambleSpan => ({
      start: window.from,
      end: window.to,
      window,
      bounds: window.bounds.slice(0, -1).map((start, index) => {
        const end: number = window.bounds[index + 1]!;
        const middle: number = (start + end) / 2;
        const release: number = fore
          ? Math.max(window.from, start - (end - start) / 2)
          : start;
        const landing: number = fore ? middle : end;
        const from: EquineScrambleReadLanding = prepareLanding(window, release);
        const to: EquineScrambleReadLanding = prepareLanding(window, landing);
        const standing: EquineScrambleReadLanding = fore ? to : from;
        return {
          start,
          end,
          middle,
          swing: preparePath(from, to),
          standing: preparePath(standing),
        };
      }),
      after: AutoMovieEngineKeyframeSearch.prepareFirstAfter(
        window.bounds.length,
        (index: number): number => window.bounds[index]!,
      ),
    }),
  );
  const holding: (t: number) => IEquineScrambleSpan | undefined =
    AutoMovieEngineKeyframeSearch.prepareFirstContaining(spans);
  return (
    t: number,
    goal: IQuadrupedRidePoseGoal,
    placement: IAutoMovieTransform,
  ): ReturnType<EquineFootworkLimbGoal> => {
    // A window holds the seconds strictly inside both of its ends.
    const span: IEquineScrambleSpan | undefined = holding(t);
    if (span === undefined || t <= span.start) return { success: true, value: goal };
    const window: AutoMovieArchetypeEquineScramble.IWindow = span.window;
    const amount: number = share(
      Math.min(
        1,
        (t - window.from) / window.entry,
        (window.to - t) / window.exit,
      ),
    );
    const { bounds } = span;
    const k: number = Math.min(
      bounds.length - 1,
      Math.max(0, span.after(t) - 1),
    );
    const bound: IEquineScrambleBound = bounds[k]!;
    const { start, end, middle }: IEquineScrambleBound = bound;
    // A fore stands from a bound's middle to its end and swings from its start to its middle; a hind the other way round.
    const swinging: boolean = fore ? t < middle : t >= middle;
    const ratio: number = swinging
      ? (t - (fore ? start : middle)) / (end - start) / 0.5
      : 0;
    const selected = (swinging ? bound.swing : bound.standing)();
    if (!selected.success) return { ...selected, value: goal };
    const path: IEquineScramblePath = selected.value;
    const world: IAutoMovieVector3 = path.point(ratio);
    const inverse: IAutoMovieQuaternion = AutoMovieEngineQuaternion.inverse(
      placement.rotation,
    );
    const local: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      inverse,
      AutoMovieEngineVector3.subtract(world, placement.translation),
    );
    const normal: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
      path.normal(ratio),
    );
    const arc: number = Math.sin(Math.PI * Math.min(1, Math.max(0, ratio)));
    const lift: number = swinging ? height * arc : 0;
    const fold: number = swinging
      ? AutoMovieArchetypeEquineScramble.FOLD * arc
      : 0;
    const x: number = goal.x ?? neutral.x;
    const value: IQuadrupedRidePoseGoal = {
      ...goal,
      x: x + (local.x - x) * amount,
      z: goal.z + (local.z - goal.z) * amount,
      orientation: AutoMovieEngineQuaternion.prepareSlerp(
        goal.orientation ?? AutoMovieEngineQuaternion.identity(),
        AutoMovieEngineQuaternion.multiply(
          inverse,
          path.rotation(ratio),
        ),
      )(amount),
      surface: {
        point: local,
        normal: AutoMovieEngineQuaternion.rotateVector(inverse, normal),
      },
      lift: goal.lift + (lift - goal.lift) * amount,
      fold: goal.fold + (fold - goal.fold) * amount,
    };
    return { ...selected, value };
  };

  function prepareLanding(
    window: AutoMovieArchetypeEquineScramble.IWindow,
    time: number,
  ): EquineScrambleReadLanding {
    function land(): ReturnType<EquineScrambleReadLanding> {
      const placed: IAutoMovieTransform = window.place(time);
      const point: IAutoMovieVector3 = AutoMovieEngineVector3.add(
          placed.translation,
          AutoMovieEngineQuaternion.rotateVector(placed.rotation, neutral),
      );
      const result = ground.landing(point, placed.rotation);
      return result.success ? result : {
        ...result,
        errors: result.errors.map((error): IAutoMovieArchetypeError => ({
          ...error,
          location: { filmTime: time, point, ...error.location },
        })),
      };
    }
    if (!fixedFooting) return land;
    const landing = land();
    return () => landing;
  }

  function preparePath(
    from: EquineScrambleReadLanding,
    to?: EquineScrambleReadLanding,
  ): () => AutoMovieArchetype.IAdmission<IEquineScramblePath> {
    function path(): AutoMovieArchetype.IAdmission<IEquineScramblePath> {
      const opening = from();
      const closing = to?.();
      const warnings: readonly IAutoMovieArchetypeError[] = [...(opening.warnings ?? []), ...(closing?.warnings ?? [])];
      const advisory = warnings.length === 0 ? {} : { warnings };
      if (!opening.success || closing?.success === false)
        return {
          success: false,
          value: null,
          errors: [...(opening.success ? [] : opening.errors), ...(closing?.success === false ? closing.errors : [])],
          ...advisory,
        };
      const first: AutoMovieArchetypeQuadrupedFooting.ILanding = opening.value;
      const last: AutoMovieArchetypeQuadrupedFooting.ILanding = closing?.value ?? first;
      const value: IEquineScramblePath = {
        point: AutoMovieEngineVector3.prepareLerp(first.point, last.point),
        normal: AutoMovieEngineVector3.prepareLerp(first.normal, last.normal),
        rotation: AutoMovieEngineQuaternion.prepareSlerp(
          first.rotation,
          last.rotation,
        ),
      };
      return { success: true, value, ...advisory };
    }
    if (!fixedFooting) return path;
    const prepared = path();
    return () => prepared;
  }
}
