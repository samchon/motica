import type { IAutoMovieInspectionLegendEntry } from "@automovie/interface";

import type { IAutoMovieRenderInspectionDiagnosticOverlay } from "../../scene/IAutoMovieRenderInspectionDiagnosticOverlay";
import type { IAutoMovieRenderInspectionDiagnosticsProps } from "../../scene/IAutoMovieRenderInspectionDiagnosticsProps";
import { createInspectionDiagnosticOverlay } from "./createInspectionDiagnosticOverlay";

/**
 * Render one review picture with the placed red and amber witness cubes.
 *
 * A one-shot use of `createInspectionDiagnosticOverlay`: the cubes are
 * built for this picture and released before returning, including on render
 * failure.
 *
 * @param props The review scene, draw callback, actual draw raster, stroke
 *   width and optional inspection or validation diagnostics.
 * @returns Legend entries for the kinds of witnesses drawn.
 */
export function renderWithInspectionDiagnostics(
  props: IAutoMovieRenderInspectionDiagnosticsProps,
): IAutoMovieInspectionLegendEntry[] {
  const overlay: IAutoMovieRenderInspectionDiagnosticOverlay =
    createInspectionDiagnosticOverlay();
  try {
    return overlay.render(props);
  } finally {
    overlay.dispose();
  }
}
