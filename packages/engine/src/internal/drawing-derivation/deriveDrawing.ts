import type {
  IAutoMovieBuiltEnvironment,
  IAutoMovieBuiltSpace,
  IAutoMovieDeriveDrawing,
  IAutoMovieDrawing,
  IAutoMovieDrawingAnnotation,
  IAutoMovieDrawingAnnotationSpec,
  IAutoMovieDrawingDesignIndex,
  IAutoMovieDrawingDimension,
  IAutoMovieDrawingDimensionSpec,
  IAutoMovieDrawingFeatureResolution,
  IAutoMovieDrawingFrame,
  IAutoMovieDrawingGap,
  IAutoMovieDrawingOpeningMark,
  IAutoMovieDrawingRegion,
  IAutoMovieDrawingView,
  IAutoMovieConstraintValidation,
} from "@automovie/interface";

import { AutoMovieEngineRenderTarget } from "../../render/AutoMovieEngineRenderTarget";
import { AutoMovieEngineCanonicalJson } from "../../text/AutoMovieEngineCanonicalJson";
import { validateBuiltEnvironment } from "../built-environment-validation/validateBuiltEnvironment";
import { drawingPartDemand } from "../drawing-design/drawingPartDemand";
import { indexDrawingDesign } from "../drawing-design/indexDrawingDesign";
import { openingFillElements } from "../drawing-design/openingFillElements";
import { visibleOpenings } from "../drawing-design/visibleOpenings";
import { resolveDrawingFeature } from "../drawing-feature/resolveDrawingFeature";
import { draftDrawingLines } from "../drawing-linework/draftDrawingLines";
import { drawingExtent } from "../drawing-projection/drawingExtent";
import { drawingFrame } from "../drawing-projection/drawingFrame";
import { drawingHasCut } from "../drawing-projection/drawingHasCut";
import { drawingIncludedSpaces } from "../drawing-projection/drawingIncludedSpaces";
import { projectDrawingPoint } from "../drawing-projection/projectDrawingPoint";
import { roundDrawingPoint } from "../drawing-rounding/roundDrawingPoint";
import { roundDrawingVector } from "../drawing-rounding/roundDrawingVector";
import { compareCodeUnits } from "../text-order/compareCodeUnits";
import { DRAWING_FIXED_GAPS } from "./DRAWING_FIXED_GAPS";
import type { IDeriveDrawingDrafted } from "./IDeriveDrawingDrafted";
import { dimensionOf } from "./dimensionOf";
import { markOpenings } from "./markOpenings";
import { requireUniqueIds } from "./requireUniqueIds";
import { sectionRegions } from "./sectionRegions";

export function deriveDrawing(
  props: IAutoMovieDeriveDrawing.IProps,
): IAutoMovieDrawing {
  const {
    environment,
    view,
  }: { environment: IAutoMovieBuiltEnvironment; view: IAutoMovieDrawingView } =
    props;
  const validated: IAutoMovieConstraintValidation = validateBuiltEnvironment({
    environment,
  });
  if (validated.success === false) {
    const first: (typeof validated.errors)[number] =
      validated.errors[0]!;
    throw new Error(
      `built environment "${environment.id}" is invalid at ${first.path}: ${first.expected}`,
    );
  }
  requireUniqueIds(view, "dimension", view.dimensions);
  requireUniqueIds(view, "annotation", view.annotations);
  const frame: IAutoMovieDrawingFrame = drawingFrame(view);
  const cut: boolean = drawingHasCut(view.projection);
  const spaces: Set<string> | null = drawingIncludedSpaces(environment, view);
  const drawn = (kind: string, space: string | null): boolean =>
    (view.elementKinds.length === 0 || view.elementKinds.includes(kind)) &&
    (spaces === null || (space !== null && spaces.has(space)));
  const openingsInView = visibleOpenings(environment, spaces);
  const design: IAutoMovieDrawingDesignIndex = indexDrawingDesign(
    environment,
    drawingPartDemand(
      environment,
      [
        ...environment.elements.filter((element) => drawn(element.kind, element.space)).map((element) => element.id),
        ...openingFillElements(openingsInView),
      ],
      [
        ...view.dimensions.flatMap((dimension) => [dimension.from, dimension.to]),
        ...view.annotations.map((annotation) => annotation.target),
      ],
    ),
  );
  const gaps: IAutoMovieDrawingGap[] = [];

  // A space filter naming a space the design does not declare is a dangling
  // reference, reported once per distinct name. An element kind is an open
  // vocabulary with no registry, so a kind matching nothing is an honest empty
  // sheet rather than a mistake.
  const declared: Set<string> = new Set(
    environment.spaces.map((space: IAutoMovieBuiltSpace): string => space.id),
  );
  const unknownSpaces: string[] = [...new Set(view.spaces)]
    .filter((id: string): boolean => !declared.has(id))
    .sort(compareCodeUnits);
  if (unknownSpaces.length !== 0)
    gaps.push({
      subject: "view-space-filter",
      status: "not-run",
      reason: `the view restricts itself to ${unknownSpaces.length} space(s) this design does not declare (${unknownSpaces.join(", ")}), so nothing could be selected for them`,
      remedy:
        "name a space the design declares, or clear the filter to draw every space",
    });

  const drafted: IDeriveDrawingDrafted = draftDrawingLines({
    environment,
    view,
    frame,
    design,
    cut,
    drawn,
  });
  if (drafted.unresolvedModels !== 0)
    gaps.push({
      subject: "external-model-geometry",
      status: "not-run",
      reason: `${drafted.unresolvedModels} drawn element(s) cite a builder-owned runtime model whose geometry this design does not carry`,
      remedy:
        "author the element's geometry as an environment-owned model, or derive the drawing after the builder has resolved the external asset",
    });

  const regions: IAutoMovieDrawingRegion[] = cut
    ? sectionRegions(environment, frame, design, spaces, gaps)
    : [];
  const openings: IAutoMovieDrawingOpeningMark[] = markOpenings(
    openingsInView,
    frame,
    design,
    gaps,
  );
  gaps.push(...DRAWING_FIXED_GAPS);

  const dimensions: IAutoMovieDrawingDimension[] = view.dimensions.map(
    (spec: IAutoMovieDrawingDimensionSpec): IAutoMovieDrawingDimension =>
      dimensionOf(environment, design, frame, spec),
  );
  const annotations: IAutoMovieDrawingAnnotation[] = view.annotations.map(
    (spec: IAutoMovieDrawingAnnotationSpec): IAutoMovieDrawingAnnotation => {
      const resolution: IAutoMovieDrawingFeatureResolution =
        resolveDrawingFeature(environment, spec.target, design);
      return resolution.status === "stale"
        ? {
            id: spec.id,
            text: spec.text,
            status: "stale",
            at: null,
            reason: resolution.reason,
          }
        : {
            id: spec.id,
            text: spec.text,
            status: "resolved",
            at: roundDrawingPoint(
              projectDrawingPoint(frame, resolution.point!),
            ),
            reason: null,
          };
    },
  );
  if (
    annotations.some(
      (annotation: IAutoMovieDrawingAnnotation): boolean =>
        annotation.status === "resolved",
    )
  )
    gaps.push({
      subject: "note-text-extent",
      status: "unsupported",
      reason:
        "a note resolves to the page point its text is set from, and the width and height of the glyphs that text becomes are not measured, because the derivation carries no font metrics",
      remedy:
        "read the note's position as an anchor and measure the set text in whatever renders it; the drawing's extent holds every note's anchor and not necessarily its last letter",
    });
  gaps.sort((left: IAutoMovieDrawingGap, right: IAutoMovieDrawingGap): number =>
    compareCodeUnits(left.subject, right.subject),
  );

  const drawing: Omit<IAutoMovieDrawing, "digest"> = {
    version: 1,
    protocol: "automovie.drawing.v1",
    view: view.id,
    projection: view.projection,
    discipline: view.discipline,
    scale: view.scale,
    environment: environment.id,
    frame: {
      origin: roundDrawingVector(frame.origin),
      right: roundDrawingVector(frame.right),
      up: roundDrawingVector(frame.up),
      normal: roundDrawingVector(frame.normal),
    },
    extent: drawingExtent({
      lines: drafted.lines,
      regions,
      openings,
      dimensions,
      annotations,
    }),
    lines: drafted.lines,
    regions,
    openings,
    dimensions,
    annotations,
    gaps,
  };
  return {
    ...drawing,
    digest: AutoMovieEngineRenderTarget.autoMovieRenderDigest(
      AutoMovieEngineCanonicalJson.canonicalize(drawing),
    ),
  };
}
