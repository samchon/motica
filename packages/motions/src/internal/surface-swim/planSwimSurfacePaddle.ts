import { AutoMovieEngineKeyframeSearch } from "@automovie/engine";
import type {
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanExerciseKey,
  IAutoMovieMotionHumanPosture,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareScalarProgress } from "../phase-clock/prepareScalarProgress";
import { exerciseKeyMirror } from "../exercise-keys/exerciseKeyMirror";
import { prepareExerciseKeyBlend } from "../exercise-keys/prepareExerciseKeyBlend";
import { prepareExerciseKeyFrom } from "../exercise-keys/prepareExerciseKeyFrom";
import { prepareExerciseKeyPinnedHeading } from "../exercise-keys/prepareExerciseKeyPinnedHeading";
import { prepareHumanTrunkRegion } from "../trunk-pose/prepareHumanTrunkRegion";
import { CYCLE as PLAN_SWIM_SURFACE_PADDLE_CYCLE } from "./plan-swim-surface-paddle/CYCLE";
import { DIP } from "./plan-swim-surface-paddle/DIP";
import type { IPaddlePhase } from "./plan-swim-surface-paddle/IPaddlePhase";
import type { IPaddleProps } from "./plan-swim-surface-paddle/IPaddleProps";
import type { IPaddleSpan } from "./plan-swim-surface-paddle/IPaddleSpan";
import { TRAVEL_PER_CYCLE } from "./plan-swim-surface-paddle/TRAVEL_PER_CYCLE";
import { HIPS } from "./swim-stroke/HIPS";

/**
 * Front paddle travels on the surface with short alternating submerged
 * reaches and pulls, and alternating kicks from the hip. The Swimming
 * Teachers' Association describes front paddle and vertical treading
 * separately (School Swimming Manual, Beginner, lessons 2 and 3,
 * https://www.sta.co.uk/wp-content/uploads/2017/05/STA-School-Swimming-Manual.pdf).
 * The trim, cadence, travel and clearance model a short film passage and
 * have no measured speed calibration. Falter is one authored loss of rhythm,
 * followed by a chance to breathe and continue in another surface action.
 */
export function planSwimSurfacePaddle(
  props: IPaddleProps,
): IAutoMovieMotionHumanActionPlan {
  const { body, entry, water, tempo, turn } = props;
  const makeKey: ReturnType<typeof prepareExerciseKeyFrom> =
    prepareExerciseKeyFrom(body);
  const reach: IAutoMovieMotionHumanExerciseKey.IKey = makeKey(
    { pitch: 67, neck: -37 },
    { ankle: -25, raise: 20 },
    { shoulder: 32, elbow: 76, hip: 12, knee: 29 },
    { shoulder: 91, elbow: 25, hip: -6, knee: 13 },
  );
  const pull: IAutoMovieMotionHumanExerciseKey.IKey = makeKey(
    { pitch: 67, neck: -37 },
    { ankle: -25, raise: 20 },
    { shoulder: 56, elbow: 83, hip: -5, knee: 14 },
    { shoulder: 52, elbow: 47, hip: 14, knee: 32 },
  );
  const phases: readonly IPaddlePhase[] = props.falter
    ? [
        { ratio: 0, key: reach, air: 0.03 },
        { ratio: 0.31, key: pull, air: 0.022 },
        {
          ratio: DIP,
          key: makeKey(
            { pitch: 52, roll: 13, neck: -20 },
            { ankle: -20, raise: 28 },
            { shoulder: 66, elbow: 86, hip: 26, knee: 49 },
            { shoulder: 21, elbow: 55, hip: 5, knee: 34 },
          ),
          air: -0.025,
        },
        { ratio: 0.8, key: exerciseKeyMirror(reach), air: 0.025 },
        { ratio: 1, key: exerciseKeyMirror(pull), air: 0.035 },
      ]
    : [
        { ratio: 0, key: reach, air: 0.025 },
        { ratio: 0.25, key: pull, air: 0.03 },
        { ratio: 0.5, key: exerciseKeyMirror(reach), air: 0.025 },
        { ratio: 0.75, key: exerciseKeyMirror(pull), air: 0.03 },
        { ratio: 1, key: reach, air: 0.025 },
      ];
  const spans: IPaddleSpan[] = phases
    .slice(1)
    .map((to: IPaddlePhase, index: number): IPaddleSpan => {
      const from: IPaddlePhase = phases[index]!;
      return {
        from,
        to,
        blend: prepareExerciseKeyBlend(from.key, to.key),
        progress: prepareScalarProgress({
          from: from.ratio,
          to: to.ratio,
        }),
      };
    });
  const spanAt: (ratio: number) => number =
    AutoMovieEngineKeyframeSearch.prepareFirstAfter(
      spans.length,
      (index: number): number => spans[index]!.to.ratio,
    );
  const period: number =
    PLAN_SWIM_SURFACE_PADDLE_CYCLE[props.falter ? "falter" : "paddle"] * tempo;
  const duration: number = period * props.cycles;
  const trajectory: number =
    props.falter || props.stationary === true
      ? 0
      : props.cycles * TRAVEL_PER_CYCLE;
  const heading: number = (entry.yaw * Math.PI) / 180;
  const mouth: ReturnType<typeof prepareHumanTrunkRegion> =
    prepareHumanTrunkRegion({ body, region: "mouth" });
  const pin: ReturnType<typeof prepareExerciseKeyPinnedHeading> =
    prepareExerciseKeyPinnedHeading(body, HIPS, HIPS);
  function posture(
    t: number,
    projection?: IAutoMovieMotionHumanPosture.Projection,
  ): IAutoMovieMotionHumanPosture {
    const clamped: number = Math.max(0, Math.min(duration, t));
    const cycles: number = clamped / period;
    const cycle: number = props.falter ? cycles : cycles - Math.floor(cycles);
    const span: IPaddleSpan = spans[Math.min(spanAt(cycle), spans.length - 1)]!;
    const u: number = span.progress(cycle);
    const ratio: number = clamped / duration;
    const headed: number = turn * ratio;
    // The chord of a constant-curvature path lies along the midpoint heading.
    const half: number = (headed * Math.PI) / 360;
    const along: number = heading + half;
    const distance: number =
      trajectory * ratio * (half === 0 ? 1 : Math.sin(half) / half);
    const hip: IAutoMovieVector3 = {
      x: entry.root.x + Math.sin(along) * distance,
      y: water,
      z: entry.root.z + Math.cos(along) * distance,
    };
    const posed: IAutoMovieMotionHumanPosture = pin(
      span.blend(u),
      entry.yaw + headed,
      hip,
      projection,
    );
    const clearance: number = span.from.air + (span.to.air - span.from.air) * u;
    return {
      ...posed,
      root: {
        ...posed.root,
        y: posed.root.y + water + clearance - mouth(posed).point.y,
      },
    };
  }
  const events: IAutoMovieMotionEvent[] = props.falter
    ? [
        { name: "falter", time: 0.31 * duration },
        { name: "dip", time: DIP * duration },
        { name: "breath", time: 0.8 * duration },
      ]
    : Array.from(
        { length: props.cycles },
        (_: unknown, i: number): IAutoMovieMotionEvent[] => [
          { name: "reachRight" + (i + 1), time: i * period },
          { name: "reachLeft" + (i + 1), time: (i + 0.5) * period },
          { name: "breath" + (i + 1), time: (i + 0.75) * period },
        ],
      ).flat();
  events.push({ name: "relax", time: duration });
  return {
    end: duration,
    contacts: [],
    events,
    posture,
  };
}
