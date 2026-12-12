import { AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieMotionError, IAutoMovieResult, IAutoMovieVector3 } from "@automovie/interface";

import { EPSILON } from "./operate-long-insert-trajectory/EPSILON";
import type { Hand as OperateLongInsertTrajectoryHand } from "./operate-long-insert-trajectory/Hand";
import type { IProps as IOperateLongInsertTrajectoryProps } from "./operate-long-insert-trajectory/IProps";
import type { IRange as IOperateLongInsertTrajectoryRange } from "./operate-long-insert-trajectory/IRange";
import type { IResult as IOperateLongInsertTrajectoryResult } from "./operate-long-insert-trajectory/IResult";
import type { ISegment as IOperateLongInsertTrajectorySegment } from "./operate-long-insert-trajectory/ISegment";
import type { IState as IOperateLongInsertTrajectoryState } from "./operate-long-insert-trajectory/IState";
import type { Kind as OperateLongInsertTrajectoryKind } from "./operate-long-insert-trajectory/Kind";
import { MOST } from "./operate-long-insert-trajectory/MOST";
import { clampToward } from "./operate-long-insert-trajectory/clampToward";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/**
 * The trajectory of a long insertion (`operateLongInsert`): a staff driven down a
 * bore farther than one grip reaches, hand over hand, with steps where the
 * stance runs out, then drawn out the same way when asked. Every place is read
 * on the bore's axis, `X(u) = mouth + u n`, `u` metres out of the mouth along
 * its outward normal `n`, in closed form.
 *
 * Each hand reaches the stretch of the axis within its shoulder's reach, the
 * chord the reach sphere cuts from the line (the line-sphere roots
 * `pickUpStepReach` takes too), never nearer the mouth than the clearance a
 * hand keeps off the muzzle's face. The carrying hand (`A`, the one that held
 * the staff as the act began) holds nearer the mouth and the steadying hand
 * (`B`) a hand's breadth behind it on the staff, so the two never pass. A cycle
 * drives the staff in with both hands together (A carries, B moves with it),
 * slides B back out along the staff as far as it reaches, then slides A back
 * out to just inside B while B steadies the staff, so the hands regrip in turn.
 * When a cycle can gain nothing more, the body steps along the bore's
 * horizontal line, toward the mouth going in and away coming out, as far as
 * keeps both held places within reach. Drawing out mirrors it: both hands pull
 * out together, A slides back in to the mouth, then B to just behind it. At the
 * end A slides back to the place it held the staff at the start, the head at
 * the mouth, so the grip it keeps afterwards is the one it entered with.
 *
 * `slide` is how far A has moved along the staff from its entry grip, away from
 * the working point; the depth follows as `d = l + slide - uA`, `l` the entry
 * grip's distance behind the working point.
 * Parameter props: The bore, the shoulders, the staff and the depth.
 * Returns: The stance before the first stroke, the presentation and the
 * segments in order.
 * When the staff is too short for the depth, or no
 * stance holds the presentation or the next grip.
 */
export function operateLongInsertTrajectory(
  props: IOperateLongInsertTrajectoryProps,
  filmTime?: number,
): IAutoMovieResult<IOperateLongInsertTrajectoryResult, IAutoMovieMotionError, null> {
  const n: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(props.normal);
  const along: IAutoMovieVector3 = props.step;
  function at(distance: number): IAutoMovieVector3 {
    return AutoMovieEngineVector3.add(
      props.mouth,
      AutoMovieEngineVector3.scale(n, distance),
    );
  }
  function shoulder(
    hand: OperateLongInsertTrajectoryHand,
    x: number,
  ): IAutoMovieVector3 {
    return AutoMovieEngineVector3.add(
      props.shoulders[hand],
      AutoMovieEngineVector3.scale(along, x),
    );
  }
  // The hand's chord of the axis at a stance.
  function chord(
    hand: OperateLongInsertTrajectoryHand,
    x: number,
  ): IOperateLongInsertTrajectoryRange {
    const m: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      props.mouth,
      shoulder(hand, x),
    );
    const b: number = AutoMovieEngineVector3.dot(n, m);
    const disc: number =
      b * b - AutoMovieEngineVector3.dot(m, m) + props.reach * props.reach;
    if (disc < 0) return { lo: Infinity, hi: -Infinity };
    return { lo: -b - Math.sqrt(disc), hi: -b + Math.sqrt(disc) };
  }
  // The stances, metres along the step line, that keep a place within a
  // hand's reach.
  function stances(
    hand: OperateLongInsertTrajectoryHand,
    distance: number,
  ): IOperateLongInsertTrajectoryRange {
    const p: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      at(distance),
      props.shoulders[hand],
    );
    const b: number = AutoMovieEngineVector3.dot(p, along);
    const disc: number =
      b * b - AutoMovieEngineVector3.dot(p, p) + props.reach * props.reach;
    if (disc < 0) return { lo: Infinity, hi: -Infinity };
    return { lo: b - Math.sqrt(disc), hi: b + Math.sqrt(disc) };
  }
  function both(uA: number, uB: number): IOperateLongInsertTrajectoryRange {
    const a: IOperateLongInsertTrajectoryRange = stances("A", uA);
    const b: IOperateLongInsertTrajectoryRange = stances("B", uB);
    return { lo: Math.max(a.lo, b.lo), hi: Math.min(a.hi, b.hi) };
  }
  function refuse(reason: string, fix: string): ReturnType<typeof refuseHumanMotion> {
    return refuseHumanMotion({
      kind: "reach",
      axis: "kind",
      value: props.depth,
      feasible: {
        kind: "range",
        minimum: 0,
        maximum: Math.max(0, props.shaft.hi - props.clear - props.gap),
        unit: "m",
      },
      reason,
      fix,
    }, filmTime);
  }
  if (props.depth > props.shaft.hi - props.clear - props.gap)
    return refuse(
      `the staff's grip runs ${props.shaft.hi.toFixed(3)} m behind its working point, so with a hand's clearance and a second hand behind it no more than ${(props.shaft.hi - props.clear - props.gap).toFixed(3)} m goes in, short of ${props.depth.toFixed(3)} m`,
      "use a longer staff, or insert less deep",
    );

  // The presentation: the working point at the mouth, A where it holds the
  // staff and B a hand's breadth behind it.
  const l: number = props.grip;
  const behind: number = Math.min(l + props.gap, props.shaft.hi);
  const segments: IOperateLongInsertTrajectorySegment[] = [];
  function stanceFor(uA: number, uB: number, from: number): number | undefined {
    const range: IOperateLongInsertTrajectoryRange = both(uA, uB);
    if (range.lo > range.hi) return undefined;
    return Math.min(range.hi, Math.max(range.lo, from));
  }
  const first: number | undefined = stanceFor(l, behind, 0);
  if (first === undefined)
    return refuse(
      `no stance along the bore puts the staff's grip ${l.toFixed(3)} m out of the mouth and a second hand behind it within both arms`,
      "take the staff nearer its working point, or stand nearer the bore's line",
    );
  const presented: IOperateLongInsertTrajectoryState = {
    x: first,
    uA: l,
    uB: behind,
    slide: 0,
  };
  let state: IOperateLongInsertTrajectoryState = { ...presented };
  function depth(s: IOperateLongInsertTrajectoryState): number {
    return l + s.slide - s.uA;
  }
  // A segment from the state it leaves, which is the one it reaches after.
  function push(
    kind: OperateLongInsertTrajectoryKind,
    from: IOperateLongInsertTrajectoryState,
    to: IOperateLongInsertTrajectoryState,
  ): IOperateLongInsertTrajectoryState {
    segments.push({ kind, from, to });
    return to;
  }
  function step(
    from: IOperateLongInsertTrajectoryState,
    toward: number,
    lowest: boolean,
  ): IOperateLongInsertTrajectoryState | undefined {
    // The stance keeping both held places within reach, as far as it goes
    // the way asked.
    const range: IOperateLongInsertTrajectoryRange = both(from.uA, from.uB);
    if (range.lo > range.hi) return undefined;
    const x: number = lowest
      ? Math.max(range.lo, Math.min(from.x, toward))
      : Math.min(range.hi, Math.max(from.x, toward));
    if (Math.abs(x - from.x) <= EPSILON) return undefined;
    return push("step", from, { ...from, x });
  }

  // Drive in.
  for (let k: number = 0; depth(state) < props.depth - EPSILON; ++k) {
    if (k >= MOST)
      return refuse(
        `the staff makes no headway down the bore after ${MOST} strokes, regrips and steps`,
        "stand nearer the bore's line",
      );
    const a: IOperateLongInsertTrajectoryRange = chord("A", state.x);
    const b: IOperateLongInsertTrajectoryRange = chord("B", state.x);
    const gain: number = Math.min(
      state.uA - Math.max(a.lo, props.clear),
      state.uB - b.lo,
      props.depth - depth(state),
    );
    if (gain > EPSILON) {
      state = push("push", state, {
        ...state,
        uA: state.uA - gain,
        uB: state.uB - gain,
      });
      continue;
    }
    // Regrip: B as far back as it reaches on the staff, then A behind it.
    const end: number = props.shaft.hi - depth(state);
    const uB: number = Math.min(b.hi, end);
    const uA: number = Math.min(a.hi, uB - props.gap);
    const next: number = uA - Math.max(a.lo, props.clear);
    if (uB > state.uB + EPSILON && uA > state.uA + EPSILON && next > EPSILON) {
      state = push("slideB", state, { ...state, uB });
      state = push("slideA", state, {
        ...state,
        uA,
        slide: state.slide + (uA - state.uA),
      });
      continue;
    }
    // The stance runs out: step toward the mouth until the held places lie
    // at the arms' far reach, so the next stroke runs the whole chord.
    const stepped: IOperateLongInsertTrajectoryState | undefined = step(
      state,
      Infinity,
      false,
    );
    if (stepped === undefined)
      return refuse(
        `at ${depth(state).toFixed(3)} m down the bore no stance keeps both hands on the staff and brings the carrying hand nearer the mouth`,
        "stand nearer the bore's line",
      );
    state = stepped;
  }

  // Draw out.
  for (let k: number = 0; props.withdraw && depth(state) > EPSILON; ++k) {
    if (k >= MOST)
      return refuse(
        `the staff makes no headway out of the bore after ${MOST} strokes, regrips and steps`,
        "stand nearer the bore's line",
      );
    const a: IOperateLongInsertTrajectoryRange = chord("A", state.x);
    const b: IOperateLongInsertTrajectoryRange = chord("B", state.x);
    const gain: number = Math.min(
      a.hi - state.uA,
      b.hi - state.uB,
      depth(state),
    );
    if (gain > EPSILON) {
      state = push("pull", state, {
        ...state,
        uA: state.uA + gain,
        uB: state.uB + gain,
      });
      continue;
    }
    // Regrip: A back in toward the mouth, on the staff outside it, then B.
    const uA: number = Math.max(
      a.lo,
      props.clear,
      props.shaft.lo - depth(state),
    );
    const uB: number = Math.max(b.lo, uA + props.gap);
    const next: number = Math.min(a.hi - uA, b.hi - uB);
    if (uA < state.uA - EPSILON && next > EPSILON) {
      state = push("slideA", state, {
        ...state,
        uA,
        slide: state.slide + (uA - state.uA),
      });
      if (uB < state.uB - EPSILON)
        state = push("slideB", state, { ...state, uB });
      continue;
    }
    // The stance runs out: step back from the mouth until the held places
    // lie at the arms' near reach.
    const stepped: IOperateLongInsertTrajectoryState | undefined = step(
      state,
      -Infinity,
      true,
    );
    if (stepped === undefined)
      return refuse(
        `at ${depth(state).toFixed(3)} m down the bore no stance keeps both hands on the staff and lets them draw it farther out`,
        "stand nearer the bore's line",
      );
    state = stepped;
  }

  // Home: A back to the place it entered with, B clear behind it. Each hand
  // slides where it stands as far toward its place as its reach allows (the
  // chord at the stance), B first so A never passes it; only when a place
  // lies beyond reach does the body step, toward the stances that reach the
  // places, as far as keeps the hands where they hold.
  if (props.withdraw && Math.abs(state.slide) > EPSILON) {
    const home: number = l - depth(state);
    const goalB: number = Math.max(state.uB, home + props.gap);
    for (let k: number = 0; Math.abs(state.uA - home) > EPSILON; ++k) {
      if (k >= MOST)
        return refuse(
          `the carrying hand makes no headway back to the place it took the staff by after ${MOST} slides and steps`,
          "stand nearer the bore's line",
        );
      const a: IOperateLongInsertTrajectoryRange = chord("A", state.x);
      const b: IOperateLongInsertTrajectoryRange = chord("B", state.x);
      const uB: number = clampToward(state.uB, goalB, b);
      if (Math.abs(uB - state.uB) > EPSILON)
        state = push("slideB", state, { ...state, uB });
      const uA: number = clampToward(state.uA, home, {
        lo: Math.max(a.lo, props.clear),
        hi: Math.min(a.hi, state.uB - props.gap),
      });
      if (Math.abs(uA - state.uA) > EPSILON)
        state = push("slideA", state, {
          ...state,
          uA,
          slide: state.slide + (uA - state.uA),
        });
      if (Math.abs(state.uA - home) <= EPSILON) break;
      const reached: IOperateLongInsertTrajectoryRange = both(home, goalB);
      const held: IOperateLongInsertTrajectoryRange = both(state.uA, state.uB);
      const x: number = Math.min(
        held.hi,
        Math.max(held.lo, Math.min(reached.hi, Math.max(reached.lo, state.x))),
      );
      if (held.lo > held.hi || Math.abs(x - state.x) <= EPSILON)
        return refuse(
          "no stance lets the carrying hand return to the place it took the staff by",
          "stand nearer the bore's line",
        );
      state = push("step", state, { ...state, x });
    }
  }
  return { success: true, value: { presented, segments } };
}
