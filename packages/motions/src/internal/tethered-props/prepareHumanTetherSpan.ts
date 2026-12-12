import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanPerformanceState,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanTether,
  IAutoMovieVector3,
} from "@automovie/interface";

import { findHumanProp } from "../action-placement";
import type { IHumanPerformanceState } from "../performance-state/IHumanPerformanceState";
import { humanTetherCatenary } from "./humanTetherCatenary";
import {
  readDeclaredHumanTetherProp as declared,
} from "./readDeclaredHumanTetherProp";
import { refuseHumanTether as refuse } from "./refuseHumanTether";

/** Read the displayed line between its named endpoints with its current paid-out length. */
export function prepareHumanTetherSpan(
  self: IHumanPerformanceState,
  subject: string,
  id: string,
): IAutoMovieResult<(t: number) => IAutoMovieMotionHumanTether.ISpan, IAutoMovieMotionError, null> {
  const source: IAutoMovieMotionHumanPerformanceState.IPropState | undefined =
    findHumanProp(self, subject);
  const owner: ReturnType<typeof declared> = declared(source, subject);
  if (!owner.success) return owner;
  const index: number = owner.value.tethers?.findIndex(
    (line: IAutoMovieMotionHumanTether): boolean => line.id === id,
  ) ?? -1;
  const bound: NonNullable<IAutoMovieMotionHumanPerformanceState.IPropState["lines"]>[number] | undefined =
    source?.lines?.[index];
  if (bound === undefined)
    return refuse("tether", id, `the prop ${subject} declares no line named ${id}`);
  if (!bound.success) return bound;
  const line: IAutoMovieMotionHumanPerformanceState.ITethered = bound.value;
  function value(t: number): IAutoMovieMotionHumanTether.ISpan {
    const from: IAutoMovieVector3 = line.near(line.fromFrame(t));
    const to: IAutoMovieVector3 = line.far(line.toFrame(t));
    const length: number = line.out(line.paid?.(t) ?? 0);
    const taut: boolean =
      AutoMovieEngineVector3.distance(from, to) >= length - 1e-9;
    return {
      from,
      to,
      length,
      taut,
      points: taut ? [from, to] : humanTetherCatenary(from, to, length),
    };
  }
  return { ...bound, value };
}
