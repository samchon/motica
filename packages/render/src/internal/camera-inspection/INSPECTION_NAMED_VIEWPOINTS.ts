import type { IAutoMovieRenderViewerViewpoint } from "../../scene/IAutoMovieRenderViewerViewpoint";
import { viewerNamedViewpoints } from "./viewerNamedViewpoints";

/** Inspection camera names, including `side` for the right profile. */
export const INSPECTION_NAMED_VIEWPOINTS: readonly IAutoMovieRenderViewerViewpoint[] =
  viewerNamedViewpoints().flatMap((view: IAutoMovieRenderViewerViewpoint): IAutoMovieRenderViewerViewpoint[] =>
    view.id === "right" ? [view, { ...view, id: "side" }] : [view],
  );
