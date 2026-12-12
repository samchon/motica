import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineGravity,
  AutoMovieEngineMath,
  AutoMovieEngineMotionOscillator,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanFlight,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanFrame } from "../../../authoring/AutoMovieMotionHumanFrame";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import { ZERO } from "../../reference-frames/ZERO";
import { prepareHumanBeneathObservation } from "../../reference-frames/prepareHumanBeneathObservation";
import type { IElastic as IPrepareHumanFlightTetherElastic } from "./IElastic";
import type { IState as IPrepareHumanFlightTetherState } from "./IState";
import type { ITether as IPrepareHumanFlightTetherTether } from "./ITether";
import { prepareFree as prepareHumanFlightTetherPrepareFree } from "./prepareFree";
import { admitHumanNumericRange } from "../../human-refusal-diagnostics/admitHumanNumericRange";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/** Combine a slack ballistic leg and the existing exact oscillator at tension switches. */
export function prepareTether(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanFlight.IMeasureTether,
  start: number,
  velocity: IAutoMovieVector3 = ZERO,
): IAutoMovieResult<IPrepareHumanFlightTetherTether, IAutoMovieMotionError, IPrepareHumanFlightTetherTether | null> {
  const { length, stiffness } = props;
  const damping: number = props.damping ?? 0.1;
  for (const [axis, value, maximum, unit, open] of [
    ["length", length, null, "m", "minimum"], ["stiffness", stiffness, null, "N/m", "minimum"],
    ["damping", damping, 1, "", undefined],
  ] as const) {
    const admitted = admitHumanNumericRange(axis, value, { kind: "range", minimum: 0, maximum, unit,
      ...(open === undefined ? {} : { open }),
    });
    if (!admitted.success) return admitted;
  }
  const entered: ReturnType<ReturnType<typeof prepareHumanBeneathObservation>> =
    prepareHumanBeneathObservation(context)(start);
  if (!entered.success) return entered;
  const entry: IAutoMovieMotionHumanPosture = entered.value;
  const pivot: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> =
    AutoMovieMotionHumanFrame.prepareAt(context, { target: props.anchor })(start);
  if (!pivot.success) return withContactWarnings(pivot, entered);
  const anchor: IAutoMovieVector3 = pivot.value.position;
  const level: number = anchor.y - length;
  const initial: number = level - entry.root.y;
  if (Math.hypot(anchor.x - entry.root.x, anchor.z - entry.root.z) > AutoMovieEngineFilmTolerance.REFINEMENT ||
      anchor.y < entry.root.y || initial > 0)
    return withContactWarnings(refuseHumanMotion({
      kind: "reach", axis: "anchor", value: props.anchor,
      reason: "the root must start directly beneath the fixed anchor within the slack length",
      fix: "place the virtual anchor over the starting root and leave the cord slack",
    }, context.offset + start, anchor), entered, pivot);
  if (velocity.x !== 0 || velocity.z !== 0)
    return withContactWarnings(refuseHumanMotion({
      kind: "parameter", axis: "velocity", value: velocity,
      reason: "the prepared cord accepts vertical motion only",
      fix: "use a vertical root velocity",
    }, context.offset + start, entry.root), entered, pivot);
  if (velocity.y > 0 && velocity.y ** 2 / (2 * AutoMovieEngineGravity.STANDARD) > anchor.y - entry.root.y)
    return withContactWarnings(refuseHumanMotion({
      kind: "reach", axis: "anchor", value: props.anchor,
      reason: "the rising virtual root crosses above the anchor",
      fix: "start lower or reduce the upward animation rate",
    }, context.offset + start, anchor), entered, pivot);
  const omegaSquared: number = stiffness / context.body.massModel.mass;
  const omega: number = Math.sqrt(omegaSquared);
  const equilibrium: number = AutoMovieEngineGravity.STANDARD / omegaSquared;
  const decay: number = damping * omega;
  const frequency: number = omega / (2 * Math.PI);
  const damped: number = omega * Math.sqrt((1 - damping) * (1 + damping));
  const drag: number = (2 * decay) / omegaSquared;
  const speed: number = -velocity.y;
  const entryState: IPrepareHumanFlightTetherState = {
    extension: initial,
    speed,
  };
  const caught: IPrepareHumanFlightTetherState = {
    extension: 0,
    speed: Math.sqrt(speed ** 2 - 2 * AutoMovieEngineGravity.STANDARD * initial),
  };
  const taut: number = speed < 0
    ? (caught.speed - speed) / AutoMovieEngineGravity.STANDARD
    : initial === 0
      ? 0
      : (-2 * initial) / (caught.speed + speed);
  const first: IPrepareHumanFlightTetherElastic = elastic(caught);
  const lowest: number = taut + first.lowest;
  const deepest: number = first.lowest === Infinity
    ? equilibrium
    : first.read(first.lowest).extension;
  const prepared: IPrepareHumanFlightTetherTether = {
    measure: { taut, lowest, drop: length + deepest },
    entry,
    level,
    free: prepareHumanFlightTetherPrepareFree(entryState),
    first,
    elastic,
    recapture,
    undamped: damping === 0,
  };
  if (deepest > level) {
    const height = (time: number): number => level - (time <= taut
      ? prepared.free(time).extension : first.read(time - taut).extension);
    let through = lowest === Infinity ? taut + 1 / omega : lowest;
    while (Number.isFinite(through) && height(through) > 0) {
      const next = taut + 2 * (through - taut);
      through = next > through ? next : Infinity;
    }
    const limit = entry.root.y <= 0 || !Number.isFinite(through) ? 0 : AutoMovieEngineMath.bracketedRoot(
      height, 0, through, AutoMovieEngineFilmTolerance.REFINEMENT / Math.max(1, caught.speed),
    );
    const rejected = refuseHumanMotion({
      kind: "reach", axis: "anchor", value: level - deepest,
      reason: "the virtual root's lowest point passes the scene floor",
      fix: "raise the staged root and anchor or revise the virtual cord",
    }, context.offset + start + (Number.isFinite(lowest) ? lowest : limit), { ...entry.root, y: level - deepest });
    return withContactWarnings({ ...rejected, value: limit > 0 ? { ...prepared, limit } : null }, entered, pivot);
  }
  return withContactWarnings({ ...pivot, value: prepared }, entered);

  function elastic(state: IPrepareHumanFlightTetherState): IPrepareHumanFlightTetherElastic {
    const advance: ReturnType<typeof AutoMovieEngineMotionOscillator.prepareAdvance> =
      AutoMovieEngineMotionOscillator.prepareAdvance({
        frequency,
        damping,
        state: {
          value: { ...ZERO, y: state.extension - equilibrium },
          rate: { ...ZERO, y: state.speed },
        },
      });
    function read(t: number): IPrepareHumanFlightTetherState {
      const { value, rate } = advance(t);
      return { extension: equilibrium + value.y, speed: rate.y };
    }
    const tension: number = state.extension + drag * state.speed;
    const acceleration: number = AutoMovieEngineGravity.STANDARD - omegaSquared * tension;
    const lowest: number = crossing(state.speed, acceleration, -1);
    return { read, lowest, release };

    function release(): number {
      // The first minimum exhausts all possible slack switches of this leg,
      // since each later oscillation is closer to positive static tension.
      const rate: number = state.speed + drag * acceleration;
      const derivative: number = acceleration - drag * omegaSquared * rate;
      const minimum: number = crossing(rate, derivative, 1);
      if (minimum === Infinity || force(minimum) >= 0) return Infinity;
      const lower: number = tension > 0 ? 0 : crossing(rate, derivative, -1);
      return AutoMovieEngineMath.bracketedRoot(
        force,
        lower,
        minimum,
        16 * Number.EPSILON * Math.max(1, minimum),
      );
    }

    function force(t: number): number {
      const { extension, speed } = read(t);
      return extension + drag * speed;
    }
  }

  function recapture(leaving: IPrepareHumanFlightTetherState): number {
    // In free flight x + (c/k)v is a parabola starting at its zero.
    // The cord can pull again only on the extended side of its slack length.
    const next: number = (-2 * (leaving.speed + drag * AutoMovieEngineGravity.STANDARD)) / AutoMovieEngineGravity.STANDARD;
    if (leaving.extension + next * (leaving.speed + (AutoMovieEngineGravity.STANDARD / 2) * next) >= 0) return next;
    return (Math.sqrt(Math.max(0, leaving.speed ** 2 - 2 * AutoMovieEngineGravity.STANDARD * leaving.extension)) - leaving.speed) / AutoMovieEngineGravity.STANDARD;
  }

  function crossing(value: number, rate: number, direction: -1 | 1): number {
    if (value === 0 && rate === 0) return Infinity;
    if (damped === 0) {
      const slope: number = rate + decay * value;
      const t: number = -value / slope;
      return t > 0 && direction * slope > 0 ? t : Infinity;
    }
    const phase: number = Math.atan2(rate + decay * value, damped * value);
    const angle: number = (phase - direction * (Math.PI / 2) + 2 * Math.PI) % (2 * Math.PI);
    return (angle === 0 ? 2 * Math.PI : angle) / damped;
  }
}
