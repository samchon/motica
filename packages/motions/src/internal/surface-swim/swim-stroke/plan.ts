import { AutoMovieEngineKeyframeSearch } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanExerciseKey,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanSwimStroke,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareScalarProgress } from "../../phase-clock/prepareScalarProgress";
import { prepareExerciseKeyBlend } from "../../exercise-keys/prepareExerciseKeyBlend";
import { prepareExerciseKeyFrom } from "../../exercise-keys/prepareExerciseKeyFrom";
import { prepareExerciseKeyPinned } from "../../exercise-keys/prepareExerciseKeyPinned";
import { prepareHumanFramePoint } from "../../reference-frames/prepareHumanFramePoint";
import { prepareHumanTrunkRegion } from "../../trunk-pose/prepareHumanTrunkRegion";
import { BUTTERFLY_CUES } from "../butterfly/BUTTERFLY_CUES";
import { butterflyStroke } from "../butterfly/butterflyStroke";
import { HIPS as SWIM_STROKE_HIPS } from "./HIPS";
import { keyed as swimStrokeKeyed } from "./keyed";
import { period as swimStrokePeriod } from "./period";

/*
 * The swimming strokes written as keyed postures on the water plane : the
 * breaststroke, backstroke, butterfly and floating on the back.
 *
 * The hip joints travel half a chest's depth under the declared plane through
 * the stroke's joint-space keys. Surface backstroke and floating use a
 * shallower pin when the mouth needs air. Breaststroke travels face down.
 * Backstroke travels head first with the face up (U.S. Masters Swimming,
 * Backstroke Body Position and Rotation,
 * https://www.usms.org/fitness-and-training/guides/backstroke/body-position).
 *
 * - Breaststroke: glide (arms ahead, legs long), pull (the arms swept out and
 *   back to the shoulders' line with the head lifted to breathe), recovery (the
 *   hands under the chin, the heels drawn to the seat), kick (the arms shot
 *   ahead as the legs whip out and close). The order and the one breath a
 *   stroke are the stroke's rule (World Aquatics, Swimming Rules, the
 *   breaststroke: one arm stroke and one leg kick a cycle, in that order); the
 *   angles and the times are provisional.
 * - Backstroke: the arms alternate half a cycle apart, each recovering straight
 *   over the water and pulling out to the side and down to the hip, with one
 *   leg beat an arm (provisional; a six-beat kick is not written).
 * - Floating: one posture held, the arms and the legs a little apart.
 * - Butterfly: a bilateral arm cycle with two leg undulations at V50.
 *
 * Events: `stroke{i}` at each cycle's start, and `relax`.
 *
 * First pass: no body roll in the backstroke, no glide speed
 * that falls between kicks (the hips travel at a constant speed), no start,
 * turn or finish, and the mouth's clearance for the breaststroke's breath is
 * the key's head lift, not solved against the plane.
 */

/**
 * Plan a keyed surface stroke on a water plane.
 *
 * @param props The body, entry posture, stroke, water height in world metres,
 *   cycle count and seconds multiplier. Set `stationary` to keep the hips at
 *   the entry's horizontal position.
 * @param supineClearance Minimum mouth height above the surface in metres for
 *   backstroke or floating. Omit it when a buoyancy model sets trim.
 * @returns The pose reader, `stroke` cues numbered from one, and `relax`. The
 *   keys take the given tempo, with no additional skill or seed draw.
 */
export function plan(
  props: IAutoMovieMotionHumanSwimStroke.IPlanProps,
  supineClearance?: number,
): IAutoMovieResult<IAutoMovieMotionHumanActionPlan, IAutoMovieMotionError, null> {
  const timed: ReturnType<typeof swimStrokePeriod> = swimStrokePeriod(props.stroke, props.tempo);
  if (!timed.success) return timed;
  const seconds: number = timed.value;
  const key: ReturnType<typeof prepareExerciseKeyFrom> =
    prepareExerciseKeyFrom(props.body);
  const stroke: IAutoMovieMotionHumanSwimStroke.IStroke =
    props.stroke === "butterfly"
      ? butterflyStroke(props.body, key)
      : swimStrokeKeyed(key, props.stroke);
  // The cycle as a curve over its period: the keys in the order they are
  // reached (key 0 last), each reached at the time its span ends, by a blend
  // from the key before it.
  const reached: number[] = [];
  const progress: ((t: number) => number)[] = [];
  const blends: ((ratio: number) => IAutoMovieMotionHumanExerciseKey.IKey)[] =
    [];
  let end: number = 0;
  for (let k: number = 1; k <= stroke.keys.length; k++) {
    const index: number = k % stroke.keys.length;
    const span: number = stroke.keys[index]![1] * props.tempo;
    progress.push(
      span > 0
        ? prepareScalarProgress({ from: 0, to: span })
        : () => 1,
    );
    end += span;
    reached.push(end);
    blends.push(
      prepareExerciseKeyBlend(
        stroke.keys[
          (index + stroke.keys.length - 1) % stroke.keys.length
        ]![0],
        stroke.keys[index]![0],
      ),
    );
  }
  const duration: number = props.cycles * seconds;
  const along: IAutoMovieVector3 = prepareHumanFramePoint({
    origin: { x: 0, y: 0, z: 0 },
    yaw: props.entry.yaw,
  })({ x: 0, y: 0, z: stroke.supine ? -1 : 1 });
  const usualDepth: number = props.body.measure.chestDepth / 2;
  const pin: ReturnType<typeof prepareExerciseKeyPinned> =
    prepareExerciseKeyPinned(
      props.body,
      props.entry.yaw,
      SWIM_STROKE_HIPS,
      SWIM_STROKE_HIPS,
    );
  let depth: number = usualDepth;
  if (stroke.supine && supineClearance !== undefined) {
    // Head and hip heights relative to the pin stay fixed across these keys.
    const level: IAutoMovieMotionHumanPosture = pin(stroke.keys[0]![0], {
      x: 0,
      y: 0,
      z: 0,
    });
    const mouth: number = prepareHumanTrunkRegion({
      body: props.body,
      region: "mouth",
    })(level).point.y;
    depth = Math.min(usualDepth, mouth - supineClearance);
  }

  // The stroke's tempo stretches its keys, so it stretches the glide the
  // keys drive as well: the hips cover a cycle's distance in its time, as
  // the crawl's do (`swim`).
  const speed: number =
    props.stationary === true ? 0 : stroke.speed / props.tempo;
  const events: IAutoMovieMotionEvent[] = [];
  for (let i: number = 0; i < props.cycles; i++) {
    const opening: number = i * seconds;
    events.push({ name: `stroke${i + 1}`, time: opening });
    if (props.stroke === "butterfly")
      for (const { name, time } of BUTTERFLY_CUES)
        events.push({
          name: `${name}${i + 1}`,
          time: opening + time,
        });
  }
  events.push({ name: "relax", time: duration });
  const stepAt: (t: number) => number =
    AutoMovieEngineKeyframeSearch.prepareFirstAfter(
      reached.length,
      (index: number): number => reached[index]!,
    );
  /**
   * The actual time determines both the cyclic shape and the moving pin.
   */
  const posture: IAutoMovieMotionHumanActionPlan["posture"] = (
    t: number,
    projection?: IAutoMovieMotionHumanPosture.Projection,
  ): IAutoMovieMotionHumanPosture => {
    t = Math.min(duration, Math.max(0, t));
    let within: number = t - Math.floor(t / seconds) * seconds;
    if (t >= duration) within = 0;

    // The key being reached and how far: key 0 is reached last.
    const step: number = Math.min(reached.length - 1, stepAt(within));
    const place: number = within - (step === 0 ? 0 : reached[step - 1]!);
    const ratio: number = progress[step]!(place);
    return pin(
      blends[step]!(ratio),
      {
        x: props.entry.root.x + along.x * speed * t,
        y: props.water - depth,
        z: props.entry.root.z + along.z * speed * t,
      },
      projection,
    );
  };
  return {
    ...timed,
    value: { end: duration, events, contacts: [], posture },
  };
}
