import { refuseGeometry } from "../geometry-result/refuseGeometry";
import type {
  IAutoMovieResult,
  IAutoMovieFamily,
  IAutoMovieLoftChain,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { AutoMovieEngineLoftChain } from "../../geometry/AutoMovieEngineLoftChain";
import { controls } from "../loft/engineLoftCoefficientSource/controls";
import { validate } from "../surface-frame/engineLoftFrameSource/validate";
import { AutoMovieEngineLoftSection } from "../../geometry/AutoMovieEngineLoftSection";
import { AutoMovieEngineLoftSectionConnect } from "../../geometry/AutoMovieEngineLoftSectionConnect";
import { AutoMovieEngineLoftSectionSource } from "../../geometry/AutoMovieEngineLoftSectionSource";
import { applyConstructionContinuationTransform } from "./applyConstructionContinuationTransform";
import { constructionBoundary } from "./constructionBoundary";
import { signConstructionContinuation } from "./signConstructionContinuation";

export function applyConstructionContinuation(
  host: IAutoMovieLoftChain,
  hostEnd: "bottom" | "top",
  part: IAutoMovieLoftChain,
  partEnd: "bottom" | "top",
): IAutoMovieResult<IAutoMovieLoftChain, IAutoMovieGeometryError, null> {
  if (host.basis !== "spline" || part.basis !== "spline")
    return refuseGeometry("construction", "both chains must carry spline sections");
  if (AutoMovieEngineLoftChain.closed(host, hostEnd))
    return refuseGeometry("construction", `the host's ${hostEnd} end closes in a pole`);
  if (AutoMovieEngineLoftChain.closed(part, partEnd))
    return refuseGeometry("construction", `the part's ${partEnd} end closes in a pole`);

  // An already shared native boundary keeps both original density-specific
  // representations and every adjacent interval; copying rows cannot do so.
  if (host.order !== part.order) {
    const boundary = constructionBoundary(
      host,
      hostEnd,
      part,
      partEnd,
      signConstructionContinuation(hostEnd, partEnd),
    );
    return boundary.success ? { success: true, value: part } : boundary;
  }
  const source: IAutoMovieLoftChain.ILayer =
    hostEnd === "bottom"
      ? host.layers[0]!
      : host.layers[host.layers.length - 1]!;
  validate(source);
  controls(host, source.y);
  const index: number = partEnd === "bottom" ? 0 : part.layers.length - 1;
  const layer: IAutoMovieLoftChain.ILayer = applyConstructionContinuationTransform(
    source,
    part.layers[index]!.y,
    part.order,
    signConstructionContinuation(hostEnd, partEnd),
  );
  const layers: IAutoMovieLoftChain.ILayer[] = part.layers.slice();
  layers[index] = layer;
  if (
    !AutoMovieEngineLoftSection.present(host) &&
    !AutoMovieEngineLoftSection.present(part)
  )
    return { success: true, value: { ...part, layers } };
  const field: IAutoMovieResult<IAutoMovieFamily, IAutoMovieGeometryError, null> =
    AutoMovieEngineLoftSectionConnect.capture(
      host,
      source.y,
      signConstructionContinuation(hostEnd, partEnd),
    );
  if (!field.success) return field;
  layer.sectionSource = AutoMovieEngineLoftSectionSource.bind(
    layer,
    field.value,
  );
  return AutoMovieEngineLoftSectionConnect.finish({ ...part, layers });
}
