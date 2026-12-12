import type {
  IAutoMovieDrawCall,
  IAutoMovieInspectionViewNamed,
} from "@automovie/interface";

import type { IAutoMovieRenderInspectionHandle } from "../../scene/IAutoMovieRenderInspectionHandle";
import type { IAutoMovieRenderViewerSubjectBounds } from "../../scene/IAutoMovieRenderViewerSubjectBounds";
import type { IDrawFraming } from "./IDrawFraming";
import type { IDrawPlacement } from "./IDrawPlacement";
import { inspectDrawPlacement } from "./inspectDrawPlacement";
import { uniteSubjectBounds } from "./uniteSubjectBounds";

/**
 * The framing box of a fitted view over the call's seconds: each framing
 * second placed and inspected, and the union of what the inspection leaves
 * drawn, or its focus, measured once per view text, selection and span of
 * seconds.
 */
export async function frameDrawPlacement(
  placement: IDrawPlacement,
  call: IAutoMovieDrawCall,
  view: IAutoMovieInspectionViewNamed,
): Promise<IAutoMovieRenderViewerSubjectBounds | null> {
  function same<T>(left: readonly T[], right: readonly T[]): boolean {
    return (
      left.length === right.length &&
      left.every((value: T, i: number): boolean => value === right[i])
    );
  }
  const request: IAutoMovieDrawCall["request"] = call.request;
  function sameSelection(framing: IDrawFraming): boolean {
    return (
      framing.request.surface === request.surface &&
      framing.request.reach === request.reach &&
      framing.request.ticks === request.ticks &&
      same(framing.request.parts, request.parts) &&
      same(framing.request.hide, request.hide) &&
      same(framing.request.marks, request.marks) &&
      same(framing.request.trail, request.trail)
    );
  }
  if (call.framing?.type === "reuse") {
    const prepared: IDrawPlacement["previewFraming"] = placement.previewFraming;
    if (prepared?.view !== call.view ||
        prepared.clock !== call.framing.clock ||
        !sameSelection(prepared.framing))
      throw new Error(`No prepared preview framing matches ${call.view}`);
    return prepared.framing.bounds;
  }
  const framings: IDrawFraming[] = placement.framings.get(call.view) ?? [];
  if (call.framing === undefined) {
    const known: IDrawFraming | undefined = framings.find(
      (framing: IDrawFraming): boolean =>
        sameSelection(framing) && same(framing.frame, call.frame),
    );
    if (known !== undefined) return known.bounds;
  }
  let union: IAutoMovieRenderViewerSubjectBounds | null = null;
  for (const seconds of call.frame) {
    const handle: IAutoMovieRenderInspectionHandle = await inspectDrawPlacement(
      placement,
      call.request,
      seconds,
    );
    union = uniteSubjectBounds(union, handle.bounds(view.focus));
  }
  const framing: IDrawFraming = {
    request: {
      parts: [...request.parts],
      hide: [...request.hide],
      surface: request.surface,
      marks: [...request.marks],
      trail: [...request.trail],
      reach: request.reach,
      ticks: request.ticks,
    },
    frame: [...call.frame],
    bounds: union,
  };
  if (call.framing?.type === "prepare")
    placement.previewFraming = { view: call.view, clock: call.framing.clock, framing };
  else {
    if (view.follow) framings.length = 0;
    framings.push(framing);
    placement.framings.set(call.view, framings);
  }
  return union;
}
