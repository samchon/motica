import type { AutoMovieRenderInspection } from "../../scene/AutoMovieRenderInspection";
import { applyInspectionShadeImplementation } from "../diagnostic-overlays/applyInspectionShadeImplementation";

/** Apply a named inspection shade and return update and restore operations. */
export function applyInspectionShade(props: AutoMovieRenderInspection.IApplyShadeProps): AutoMovieRenderInspection.IApplyShadeResult {
  return applyInspectionShadeImplementation(
    props.scene,
    props.shade,
    props.depth,
    props.pose,
  );
}
