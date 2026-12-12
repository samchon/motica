import { refuseGeometry } from "../geometry-result/refuseGeometry";
import type {
  IAutoMovieResult,
  IAutoMovieFamily,
  IAutoMovieLoftChain,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { AutoMovieEngineLoftSectionConnect } from "../../geometry/AutoMovieEngineLoftSectionConnect";
import type { ConstructionBoundaryFrameJets } from "./ConstructionBoundaryFrameJets";
import { constructionBoundaryClose } from "./constructionBoundaryClose";
import { constructionBoundaryEnd } from "./constructionBoundaryEnd";
import { constructionBoundaryFrames } from "./constructionBoundaryFrames";
import { constructionBoundaryLift } from "./constructionBoundaryLift";
import { constructionBoundaryRegular } from "./constructionBoundaryRegular";
import { constructionBoundaryRows } from "./constructionBoundaryRows";

export function constructionBoundary(
  host: IAutoMovieLoftChain,
  hostEnd: "bottom" | "top",
  part: IAutoMovieLoftChain,
  partEnd: "bottom" | "top",
  sign: 1 | -1,
): IAutoMovieResult<null, IAutoMovieGeometryError> {
  for (const chain of [host, part]) {
    const rows = constructionBoundaryRows(chain);
    if (!rows.success) return rows;
    if ((chain.reliefs?.length ?? 0) !== 0)
      return refuseGeometry("construction", "Different section orders require native ends without relief fields.");
  }
  if (
    host.rule !== part.rule ||
    (host.mirrored ?? false) !== (part.mirrored ?? false) ||
    host.orientation !== part.orientation
  )
    return refuseGeometry("construction", "The native ends have different phase or outward-orientation conventions.");
  const a: IAutoMovieLoftChain.ILayer = constructionBoundaryEnd(host, hostEnd);
  const b: IAutoMovieLoftChain.ILayer = constructionBoundaryEnd(part, partEnd);
  const firstResult: IAutoMovieResult<IAutoMovieFamily, IAutoMovieGeometryError, null> =
    AutoMovieEngineLoftSectionConnect.capture(host, a.y, sign);
  const lastResult: IAutoMovieResult<IAutoMovieFamily, IAutoMovieGeometryError, null> =
    AutoMovieEngineLoftSectionConnect.capture(part, b.y);
  if (!firstResult.success) return firstResult;
  if (!lastResult.success) return lastResult;
  const first: IAutoMovieFamily = firstResult.value;
  const last: IAutoMovieFamily = lastResult.value;
  if (first.kind !== "native" || last.kind !== "native")
    return refuseGeometry("construction", "Different section orders require two actual native boundary families.");
  for (const key of ["extents", "shoulders"] as const)
    for (let q: number = 0; q < 4; q++)
      for (let derivative: number = 0; derivative < 3; derivative++)
        if (
          !constructionBoundaryClose(
            first.inputs[key][q]![derivative]!,
            last.inputs[key][q]![derivative]!,
          )
        )
          return refuseGeometry("construction", `The native ends differ in ${key} ${q}, physical order ${derivative}.`);

  const firstFrames = constructionBoundaryFrames(a);
  const lastFrames = constructionBoundaryFrames(b);
  if (!firstFrames.success) return firstFrames;
  if (!lastFrames.success) return lastFrames;
  const fa: ConstructionBoundaryFrameJets = firstFrames.value;
  const fb: ConstructionBoundaryFrameJets = lastFrames.value;
  for (let derivative: number = 0; derivative < 3; derivative++)
    for (const key of ["origin", "u", "v"] as const) {
      const factor: number =
        (derivative === 1 ? sign : 1) * (key === "v" ? sign : 1);
      for (let k: number = 0; k < 3; k++)
        if (!constructionBoundaryClose(factor * fa[derivative]![key][k]!, fb[derivative]![key][k]!))
          return refuseGeometry("construction", `The native ends differ in frame ${key}, physical order ${derivative}.`);
    }
  const firstLift = constructionBoundaryLift(a, host.order);
  const lastLift = constructionBoundaryLift(b, part.order);
  if (!firstLift.success) return firstLift;
  if (!lastLift.success) return lastLift;
  const la: readonly number[] = firstLift.value;
  const lb: readonly number[] = lastLift.value;
  for (let derivative: number = 0; derivative < 3; derivative++)
    if (
      !constructionBoundaryClose((derivative === 1 ? 1 : sign) * la[derivative]!, lb[derivative]!)
    )
      return refuseGeometry("construction", `The native ends differ in lift, physical order ${derivative}.`);
  const firstBoundary = constructionBoundaryRegular(first, fa, la);
  if (!firstBoundary.success) return firstBoundary;
  return constructionBoundaryRegular(last, fb, lb);
}
