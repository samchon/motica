import { refuseGeometry } from "../../geometry-result/refuseGeometry";
import type {
  IAutoMovieFamily,
  IAutoMovieLoftChain,
  IAutoMovieLoftSectionBoundary,
  IAutoMovieLoftSectionConnect,
  IAutoMovieLoftViewRead,
  IAutoMovieGeometryError,
  IAutoMovieResult,
} from "@automovie/interface";

import { create } from "../engineLoftSectionBoundary/create";
import { bind } from "../engineLoftSectionSource/bind";
import type { Basis } from "./Basis";
import { constant } from "./constant";

/**
 * Connect two endpoint families by a span law.
 *
 * A native end extends as a constant.
 */
export function connect(
  first: IAutoMovieFamily,
  lower: IAutoMovieLoftChain.ILayer,
  last: IAutoMovieFamily,
  upper: IAutoMovieLoftChain.ILayer,
): IAutoMovieResult<IAutoMovieLoftSectionConnect.ISpan, IAutoMovieGeometryError, null> {
  const from: number = lower.y;
  const to: number = upper.y;
  if (to <= from)
    return refuseGeometry("surface", "A continuation span needs increasing physical bounds.");
  if (first.kind === "basis" && last.kind === "basis")
    return { success: true, value: { kind: "basis", from, to } };
  const nativeEnd: "bottom" | "top" =
    first.kind === "native" ? "bottom" : "top";
  const native: Extract<IAutoMovieFamily, { kind: "native" }> =
    first.kind === "native"
      ? first
      : (last as Extract<IAutoMovieFamily, { kind: "native" }>);
  const start: IAutoMovieLoftViewRead.IJets =
    first.kind === "native" ? first.inputs : constant(native.inputs);
  const end: IAutoMovieLoftViewRead.IJets =
    last.kind === "native" ? last.inputs : constant(native.inputs);
  const law: IAutoMovieResult<IAutoMovieLoftSectionBoundary.IBridge, IAutoMovieGeometryError, null> = create(
    { station: from, inputs: start },
    { station: to, inputs: end },
  );
  if (!law.success) return law;
  if (first.kind === "native" && last.kind === "native")
    return { ...law, value: { kind: "native", law: law.value } };
  const other: Basis = first.kind === "basis" ? first : (last as Basis);
  return {
    ...law,
    value: {
      kind: "mixed",
      from,
      to,
      native: law.value,
      nativeEnd,
      basis: bind(nativeEnd === "bottom" ? upper : lower, other),
    },
  };
}
