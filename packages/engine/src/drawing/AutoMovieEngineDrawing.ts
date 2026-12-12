import type {
  AutoMovieDrawingProjection,
  IAutoMovieBoundaryFace,
  IAutoMovieBuiltElement,
  IAutoMovieBuiltEnvironment,
  IAutoMovieBuiltOpening,
  IAutoMovieBuiltSpace,
  IAutoMovieDeriveDrawing,
  IAutoMovieDeriveDrawingSchedule,
  IAutoMovieDraftDrawingLines,
  IAutoMovieDrawing,
  IAutoMovieDrawingCellSection,
  IAutoMovieDrawingDesignIndex,
  IAutoMovieDrawingEdge,
  IAutoMovieDrawingExtent,
  IAutoMovieDrawingFeature,
  IAutoMovieDrawingFeatureResolution,
  IAutoMovieDrawingFrame,
  IAutoMovieDrawingOpeningMark,
  IAutoMovieDrawingPoint,
  IAutoMovieDrawingRange,
  IAutoMovieDrawingScheduleBox,
  IAutoMovieDrawingToSvg,
  IAutoMovieDrawingTriangle,
  IAutoMovieDrawingView,
  IAutoMovieGeometryError,
  IAutoMovieHalfSpacePlane,
  IAutoMovieMeasureQuantities,
  IAutoMovieModel,
  IAutoMovieModelPart,
  IAutoMovieOpeningArc,
  IAutoMovieOpeningExtent,
  IAutoMovieOpeningFillExtent,
  IAutoMovieOpeningNominalExtent,
  IAutoMovieOpeningProfile,
  IAutoMoviePlanarPoint,
  IAutoMovieQuantityReport,
  IAutoMovieResult,
  IAutoMovieSectionDrawingSpaces,
  IAutoMovieVector3,
} from "@automovie/interface";

import { drawingCellSection } from "../internal/drawing-cells/drawingCellSection";
import { drawingCellVolume } from "../internal/drawing-cells/drawingCellVolume";
import { drawingSpaceBox } from "../internal/drawing-cells/drawingSpaceBox";
import { sectionDrawingSpaces } from "../internal/drawing-cells/sectionDrawingSpaces";
import { deriveDrawing } from "../internal/drawing-derivation/deriveDrawing";
import { drawingPartDemand } from "../internal/drawing-design/drawingPartDemand";
import { indexDrawingDesign } from "../internal/drawing-design/indexDrawingDesign";
import { resolveDrawingFeature } from "../internal/drawing-feature/resolveDrawingFeature";
import { clipDrawingTriangles } from "../internal/drawing-linework/clipDrawingTriangles";
import { draftDrawingLines } from "../internal/drawing-linework/draftDrawingLines";
import { drawingCutEdges } from "../internal/drawing-linework/drawingCutEdges";
import { drawingSilhouetteEdges } from "../internal/drawing-linework/drawingSilhouetteEdges";
import { drawingExtent } from "../internal/drawing-projection/drawingExtent";
import { drawingFrame } from "../internal/drawing-projection/drawingFrame";
import { drawingHasCut } from "../internal/drawing-projection/drawingHasCut";
import { drawingIncludedSpaces } from "../internal/drawing-projection/drawingIncludedSpaces";
import { drawingPlaneDistance } from "../internal/drawing-projection/drawingPlaneDistance";
import { drawingRange } from "../internal/drawing-projection/drawingRange";
import { projectDrawingPoint } from "../internal/drawing-projection/projectDrawingPoint";
import { roundDrawingPoint } from "../internal/drawing-rounding/roundDrawingPoint";
import { roundDrawingScalar } from "../internal/drawing-rounding/roundDrawingScalar";
import { roundDrawingVector } from "../internal/drawing-rounding/roundDrawingVector";
import { deriveDrawingSchedule } from "../internal/drawing-schedule/deriveDrawingSchedule";
import { drawingToSvg } from "../internal/drawing-svg/drawingToSvg";
import { boundaryFacePoint } from "../internal/drawing-triangles/boundaryFacePoint";
import { boundaryShellTriangles } from "../internal/drawing-triangles/boundaryShellTriangles";
import { drawingElementTriangles } from "../internal/drawing-triangles/drawingElementTriangles";
import { drawingPartTriangles } from "../internal/drawing-triangles/drawingPartTriangles";
import { drawingPolygonArea } from "../internal/drawing-triangles/drawingPolygonArea";
import { transformDrawingTriangles } from "../internal/drawing-triangles/transformDrawingTriangles";
import { triangulatePolygon } from "../internal/drawing-triangles/triangulatePolygon";
import { drawingOpeningMark } from "../internal/opening-profile/drawingOpeningMark";
import { openingArc } from "../internal/opening-profile/openingArc";
import { openingArea } from "../internal/opening-profile/openingArea";
import { openingExtent } from "../internal/opening-profile/openingExtent";
import { openingFillExtent } from "../internal/opening-profile/openingFillExtent";
import { openingHasArc } from "../internal/opening-profile/openingHasArc";
import { openingNominalExtent } from "../internal/opening-profile/openingNominalExtent";
import { openingOutlinePoints } from "../internal/opening-profile/openingOutlinePoints";
import { measureQuantities } from "../internal/quantity-takeoff/measureQuantities";

/** Package-owned drawing and quantity operations. */
export namespace AutoMovieEngineDrawing {
  /**
   * Place a boundary-local point in world metres.
   *
   * `depth` offsets along local +Z in metres and defaults to zero. Use an
   * admitted unit rotation. The authored +Z supplies the outward direction.
   *
   * @param face Boundary face whose rigid frame places the point.
   * @param point Point in the face's planar outline frame, in metres.
   * @param depth Offset along the face's local +Z axis in metres, default 0.
   * @returns World position in metres.
   */
  export function autoMovieBoundaryFacePoint(
    face: IAutoMovieBoundaryFace,
    point: IAutoMoviePlanarPoint,
    depth: number = 0,
  ): IAutoMovieVector3 {
    return boundaryFacePoint(face, point, depth);
  }
  /**
   * Build an outward-wound boundary slab in world metres.
   *
   * Place caps at zero and the authored face thickness. Use an admitted simple
   * outline. An n-corner outline yields `2n` side and `2(n - 2)` cap
   * triangles.
   *
   * @param face Boundary face giving the rigid frame, outline and thickness.
   * @returns `2n` side triangles and `2(n - 2)` cap triangles for an `n`-corner
   *   outline, in world metres.
   */
  export function autoMovieBoundaryShellTriangles(
    face: IAutoMovieBoundaryFace,
  ): IAutoMovieDrawingTriangle[] {
    return boundaryShellTriangles(face);
  }
  /**
   * Section a convex cell on an orthonormal page plane.
   *
   * Half-space normals need not be unit length. Output corners are
   * counter-clockwise in unrounded page metres. Reaching the seed square marks
   * the cell unbounded. A bounded empty polygon means the plane misses the
   * cell.
   *
   * @param frame Orthonormal page basis of the view.
   * @param planes The cell's half-spaces; normals need not be unit length.
   * @returns The section's page corners in metres, counter-clockwise, and
   *   whether the cell closed it.
   */
  export function autoMovieDrawingCellSection(
    frame: IAutoMovieDrawingFrame,
    planes: readonly IAutoMovieHalfSpacePlane[],
  ): IAutoMovieDrawingCellSection.IResult {
    return drawingCellSection(frame, planes);
  }
  /**
   * Measure a bounded convex cell in cubic metres.
   *
   * Use half-spaces with nonzero normals. Equivalent scaled planes count once.
   * Unbounded or degenerate cells return `null` .
   *
   * @param planes The cell's half-spaces `normal . p <= offset`; normals must
   *   be non-zero, which validation enforces, and need not be unit length.
   * @returns The cell's volume in cubic metres, or `null`.
   */
  export function autoMovieDrawingCellVolume(
    planes: readonly IAutoMovieHalfSpacePlane[],
  ): number | null {
    return drawingCellVolume(planes);
  }
  /**
   * Collect a world segment per triangle straddling the cut plane.
   *
   * Require a vertex strictly on each side beyond
   * `AutoMovieEngineDrawingEpsilon` . Preserve input order. The caller joins
   * or deduplicates edges if needed.
   *
   * @param frame Page basis whose origin and normal define the cut plane.
   * @param triangles World triangles of one drawable.
   * @returns One world segment per straddling triangle, in input order.
   */
  export function autoMovieDrawingCutEdges(
    frame: IAutoMovieDrawingFrame,
    triangles: readonly IAutoMovieDrawingTriangle[],
  ): IAutoMovieDrawingEdge[] {
    return drawingCutEdges(frame, triangles);
  }
  /**
   * Place the selected model parts in world metres.
   *
   * Omit `parts` to use the entire model. Triangles follow part order and use
   * the index's prepared model-frame geometry.
   *
   * @param design Index of the design the element belongs to.
   * @param element Element whose world matrix places the model.
   * @param model The element's environment-owned model.
   * @param parts Parts to include; every part of the model when omitted.
   * @returns New world triangles in metres, part by part in the given order.
   */
  export function autoMovieDrawingElementTriangles(
    design: IAutoMovieDrawingDesignIndex,
    element: IAutoMovieBuiltElement,
    model: IAutoMovieModel,
    parts: readonly IAutoMovieModelPart[] = model.parts,
  ): IAutoMovieDrawingTriangle[] {
    return drawingElementTriangles(design, element, model, parts);
  }
  /**
   * Bound all placed sheet content in page metres.
   *
   * Include placed dimension ends and note anchors as well as linework and
   * outlines. Glyphs and stale targets add no extent. Return `null` for an
   * empty sheet.
   *
   * @param drawing The drawing's placed content.
   * @returns The page box in metres, or `null`.
   */
  export function autoMovieDrawingExtent(
    drawing: Pick<
      IAutoMovieDrawing,
      "lines" | "regions" | "openings" | "dimensions" | "annotations"
    >,
  ): IAutoMovieDrawingExtent | null {
    return drawingExtent(drawing);
  }
  /**
   * Resolve an orthonormal page basis from the view.
   *
   * The normal faces the viewer and the cut passes through the authored
   * origin. A reflected ceiling view reverses page right. Degenerate axes, a
   * nonfinite origin, invalid scale or invalid depth bands throw.
   *
   * @param view The authored view.
   * @returns The page basis with unit `right`, `up` and `normal` axes.
   */
  export function autoMovieDrawingFrame(
    view: IAutoMovieDrawingView,
  ): IAutoMovieDrawingFrame {
    return drawingFrame(view);
  }
  /**
   * Identify every projection except elevation as a cutting view.
   *
   * @param projection The view's projection.
   * @returns `true` for every projection other than `elevation`.
   */
  export function autoMovieDrawingHasCut(projection: AutoMovieDrawingProjection): boolean {
    return drawingHasCut(projection);
  }
  /**
   * Include the selected space IDs and their descendants.
   *
   * An empty filter returns `null` for all spaces. An unknown ID stays in the
   * set for the caller to report.
   *
   * @param environment The validated design, whose space parents resolve and
   *   are acyclic.
   * @param view The view whose space filter applies.
   * @returns The included space ids, or `null` when the view does not filter.
   */
  export function autoMovieDrawingIncludedSpaces(
    environment: IAutoMovieBuiltEnvironment,
    view: IAutoMovieDrawingView,
  ): Set<string> | null {
    return drawingIncludedSpaces(environment, view);
  }
  /**
   * Place one opening's measured mark on the page.
   *
   * A profiled void uses its drafted outline. A fill supplies dimensions only,
   * and an unmeasured opening has null sizes. Use a validated design with a
   * host face for each profiled opening.
   *
   * @param design Index of the validated design.
   * @param frame The view's page basis.
   * @param opening Opening to mark.
   * @returns The opening's mark, carrying its identity, basis, outline and
   *   size.
   */
  export function autoMovieDrawingOpeningMark(
    design: IAutoMovieDrawingDesignIndex,
    frame: IAutoMovieDrawingFrame,
    opening: IAutoMovieBuiltOpening,
  ): IAutoMovieDrawingOpeningMark {
    return drawingOpeningMark(design, frame, opening);
  }
  /**
   * Resolve a part's triangles in model-frame metres.
   *
   * Use canonical tessellation and retain authored winding, including finite
   * partial bicubic geometry. Incomplete positions or triangles and invalid
   * indices throw.
   *
   * @param model Model owning the part; used for its id in failures.
   * @param part Part whose geometry and transform are read.
   * @returns The part's triangles in model-frame metres.
   */
  export function autoMovieDrawingPartTriangles(
    model: IAutoMovieModel,
    part: IAutoMovieModelPart,
  ): IAutoMovieDrawingTriangle[] {
    return drawingPartTriangles(model, part);
  }
  /**
   * Measure signed distance from the cut plane in metres.
   *
   * Positive distance lies on the viewer's side. Use the page frame's unit
   * normal.
   *
   * @param frame Page basis whose origin and unit normal define the plane.
   * @param point World point in metres.
   * @returns `(point - origin) . normal`, in metres.
   */
  export function autoMovieDrawingPlaneDistance(
    frame: IAutoMovieDrawingFrame,
    point: IAutoMovieVector3,
  ): number {
    return drawingPlaneDistance(frame, point);
  }
  /**
   * Measure unsigned area of a simple page ring in square metres.
   *
   * Either winding is accepted. Fewer than three corners return zero.
   *
   * @param polygon Page corners in metres.
   * @returns The enclosed area in square metres.
   */
  export function autoMovieDrawingPolygonArea(
    polygon: readonly IAutoMovieDrawingPoint[],
  ): number {
    return drawingPolygonArea(polygon);
  }
  /**
   * Fold numeric extrema in one pass.
   *
   * An empty iterable retains `+Infinity` and `-Infinity` . `NaN` values are
   * skipped.
   *
   * @param values Numbers to fold.
   * @returns The smallest and largest value seen.
   */
  export function autoMovieDrawingRange(
    values: Iterable<number>,
  ): IAutoMovieDrawingRange.IResult {
    return drawingRange(values);
  }
  /**
   * Collect world silhouette and border edges in first-seen order.
   *
   * Weld vertices on the rounded output grid. A shared edge is visible when
   * its faces disagree on facing. Edge-on faces face away, and degenerate
   * triangles are skipped.
   *
   * @param frame Page basis whose normal points back at the viewer.
   * @param triangles World triangles of one drawable, in their source winding.
   * @returns One world edge per silhouette or border edge, in first-seen order.
   */
  export function autoMovieDrawingSilhouetteEdges(
    frame: IAutoMovieDrawingFrame,
    triangles: readonly IAutoMovieDrawingTriangle[],
  ): IAutoMovieDrawingEdge[] {
    return drawingSilhouetteEdges(frame, triangles);
  }
  /**
   * Bound a declared space volume in world metres on the drawing grid.
   *
   * Shells use their vertices. Cells must be bounded by axis-aligned planes to
   * contribute an exact box. Missing or unsupported geometry returns `null` .
   *
   * @param space The validated space.
   * @returns The declared box in world metres, or `null`.
   */
  export function autoMovieDrawingSpaceBox(
    space: IAutoMovieBuiltSpace,
  ): IAutoMovieDrawingScheduleBox | null {
    return drawingSpaceBox(space);
  }
  /**
   * Serialize a derived sheet to deterministic SVG.
   *
   * Use the original view and positive pen dimensions. One model metre is
   * `1000 / scale` page millimetres. SVG y runs down. Metadata includes stale
   * targets and gaps. The document has no trailing newline.
   *
   * @param props.drawing Drawing to serialize.
   * @param props.view View the drawing was derived from; supplies the pen.
   * @returns The SVG document, lines separated by `\n`, without a trailing
   *   newline.
   */
  export function autoMovieDrawingToSvg(props: IAutoMovieDrawingToSvg.IProps): string {
    return drawingToSvg(props);
  }
  /**
   * Resolve a profile edge's signed circular arc.
   *
   * A positive bulge bows left. Use admitted bulges in `[-1, 1]` and
   * profile-frame metres. Coincident endpoints or a bulge within
   * `AutoMovieEngineOpeningBulgeEpsilon` return `null` .
   *
   * @param from Edge start, in profile-frame metres.
   * @param to Edge end, in profile-frame metres.
   * @param bulge The edge's bulge; validation keeps it within `[-1, 1]`.
   * @returns The arc's circle, start angle and signed sweep, or `null`.
   */
  export function autoMovieOpeningArc(
    from: IAutoMoviePlanarPoint,
    to: IAutoMoviePlanarPoint,
    bulge: number,
  ): IAutoMovieOpeningArc | null {
    return openingArc(from, to, bulge);
  }
  /**
   * Measure a simple opening's unsigned void area in square metres.
   *
   * Use its curved profile and round to the drawing grid. Either winding is
   * accepted.
   *
   * @param profile Opening profile with its outline and optional bulges.
   * @returns The void's area in square metres, rounded to the drawing grid.
   */
  export function autoMovieOpeningArea(profile: IAutoMovieOpeningProfile): number {
    return openingArea(profile);
  }
  /**
   * Measure an opening's conservative hull along the host face's X and Y axes.
   *
   * Output uses host-face metres on the drawing grid. Arc bounds can overstate
   * the extent for a tilted chord.
   *
   * @param profile Opening profile with its outline and optional bulges.
   * @returns Extent along the face's local X (`width`) and Y (`height`).
   */
  export function autoMovieOpeningExtent(
    profile: IAutoMovieOpeningProfile,
  ): IAutoMovieOpeningExtent.IResult {
    return openingExtent(profile);
  }
  /**
   * Measure nominal width and height from a nonempty world corner set.
   *
   * Use the greater X or Z span and the Y span, in metres on the drawing grid.
   *
   * @param corners World corners in metres, such as a filling element's
   *   triangle corners or a room box's two extremes.
   * @returns The wider horizontal span as `width` and the vertical span as
   *   `height`, in metres.
   */
  export function autoMovieOpeningFillExtent(
    corners: readonly IAutoMovieVector3[],
  ): IAutoMovieOpeningFillExtent.IResult {
    return openingFillExtent(corners);
  }
  /**
   * Detect a bulge above the shared straight-edge threshold.
   *
   * Missing bulges are straight. Coincident endpoints can still yield no
   * drawable arc.
   *
   * @param profile Opening profile to inspect.
   * @returns `true` when at least one bulge exceeds the straight-edge
   *   threshold.
   */
  export function autoMovieOpeningHasArc(profile: IAutoMovieOpeningProfile): boolean {
    return openingHasArc(profile);
  }
  /**
   * Measure one opening's nominal extent in metres on the drawing grid.
   *
   * Prefer the authored void. Otherwise report the filling element's world
   * bounds as the fill basis. Unmeasurable openings return `null` .
   *
   * @param design Index of the validated design that owns the opening.
   * @param opening Opening to size.
   * @returns The basis and the size in metres on the drawing grid, or `null`.
   */
  export function autoMovieOpeningNominalExtent(
    design: IAutoMovieDrawingDesignIndex,
    opening: IAutoMovieBuiltOpening,
  ): IAutoMovieOpeningNominalExtent.IResult {
    return openingNominalExtent(design, opening);
  }
  /**
   * Draft an implicitly closed polyline in profile-frame metres.
   *
   * Subdivide curved edges by the fixed drawing arc step. Measure void area
   * and extent directly from the curved profile.
   *
   * @param profile Opening profile with its outline and optional bulges.
   * @returns The drafted ring, in profile-frame metres.
   */
  export function autoMovieOpeningOutlinePoints(
    profile: IAutoMovieOpeningProfile,
  ): IAutoMoviePlanarPoint[] {
    return openingOutlinePoints(profile);
  }
  /**
   * Clip world triangles to the side of the plane a cut retains.
   *
   * Keep corners within `AutoMovieEngineDrawingEpsilon` . Preserve the source
   * winding and order.
   *
   * @param frame Page basis whose origin and normal define the cut plane.
   * @param triangles World triangles of one drawable.
   * @returns The kept triangles, in input order, in world metres.
   */
  export function clipAutoMovieDrawingTriangles(
    frame: IAutoMovieDrawingFrame,
    triangles: readonly IAutoMovieDrawingTriangle[],
  ): IAutoMovieDrawingTriangle[] {
    return clipDrawingTriangles(frame, triangles);
  }
  /**
   * Derive one view from a validated design.
   *
   * Invalid designs or views and duplicate dimension or annotation IDs throw.
   * Report unsupported content in `gaps` . Only the space filter limits
   * opening marks. Dimensions and notes retain author order.
   *
   * Hash the canonical JSON of the other fields with SHA-256.
   *
   * @param props.environment Design the drawing is taken from.
   * @param props.view View that decides the cut, the direction, the filters and
   *   the targets.
   * @returns The drawing, with sorted lines, regions, openings and gaps and the
   *   view's own dimension and note order.
   */
  export function deriveAutoMovieDrawing(
    props: IAutoMovieDeriveDrawing.IProps,
  ): IAutoMovieDrawing {
    return deriveDrawing(props);
  }
  /**
   * Schedule every declared occurrence of the selected subject.
   *
   * Apply no view filter. Keep one row per space. Group openings and
   * connectors by kind, model, nominal dimensions and basis. A grouped row
   * keeps its first sorted member's placement and names only a bounded member
   * prefix.
   *
   * Invalid designs return their original admission findings. Report gaps
   * and hash the canonical JSON of the other fields with SHA-256.
   *
   * @param props.environment Design the schedule is derived from.
   * @param props.subject What to schedule.
   * @returns The schedule record.
   */
  export function deriveAutoMovieDrawingSchedule(
    props: IAutoMovieDeriveDrawingSchedule.IProps,
  ): IAutoMovieDeriveDrawingSchedule.IResult {
    return deriveDrawingSchedule(props);
  }
  /**
   * Draft canonically ordered linework from a validated design and view.
   *
   * Apply kind and space filters, classify against cut and depth bands, and
   * count unresolved models. Round strokes to the drawing grid, discard
   * zero-length strokes, and merge identical strokes.
   *
   * @param props.environment The validated design.
   * @param props.view The view whose depth bands apply.
   * @param props.frame The view's resolved page basis.
   * @param props.design Index of `environment`.
   * @param props.cut Whether the view's projection cuts.
   * @param props.drawn Whether a kind and space pass the view's filters.
   * @returns The sorted lines and the count of undrawable elements.
   */
  export function draftAutoMovieDrawingLines(
    props: IAutoMovieDraftDrawingLines.IProps,
  ): IAutoMovieDraftDrawingLines.IResult {
    return draftDrawingLines(props);
  }
  /**
   * Prepare one validated design for a drawing derivation.
   *
   * The caller owns the index for one derivation. Share prepared model-frame
   * triangles for the selected part demand. Unresolved or cyclic parent links
   * violate the design contract.
   *
   * @param environment Validated design to index.
   * @param includes Part demand when the derivation knows which parts it uses.
   * @returns The index, owned by the caller for one derivation.
   */
  export function indexAutoMovieDrawingDesign(
    environment: IAutoMovieBuiltEnvironment,
    includes: (model: IAutoMovieModel, part: IAutoMovieModelPart) => boolean = () => true,
  ): IAutoMovieDrawingDesignIndex {
    return indexDrawingDesign(environment, includes);
  }
  /**
   * Measure authored geometry and report the remaining quantity gaps.
   *
   * Missing subjects have zero totals. Sum cell volumes with overlap counted
   * more than once. Keep only the largest named contributors up to the bound,
   * which must be a positive safe integer. An invalid design throws.
   *
   * Hash the canonical JSON of the other fields with SHA-256.
   *
   * @param props.environment Design the quantities are measured from.
   * @param props.maxContributors Owners named per finding; defaults to
   *   {@link AutoMovieEngineQuantityMaxContributors}.
   * @returns The quantity report.
   */
  export function measureAutoMovieQuantities(
    props: IAutoMovieMeasureQuantities.IProps,
  ): IAutoMovieQuantityReport {
    return measureQuantities(props);
  }
  /**
   * Project a world point onto the orthonormal page basis in metres.
   *
   * The output is unrounded and omits depth.
   *
   * @param frame Orthonormal page basis of the view.
   * @param point World point in metres.
   * @returns The page point in metres.
   */
  export function projectAutoMovieDrawingPoint(
    frame: IAutoMovieDrawingFrame,
    point: IAutoMovieVector3,
  ): IAutoMovieDrawingPoint {
    return projectDrawingPoint(frame, point);
  }
  /**
   * Resolve a pinned feature against the design's current operating state.
   *
   * Ordered welded vertices and edges use the drawing grid. Face indices
   * follow triangle order, and a centroid is the mean of welded vertices. A
   * missing or changed feature returns its stale reason and current count when
   * available.
   *
   * @param environment The validated design.
   * @param feature The pinned target.
   * @param design Index of `environment` to reuse; built from it when omitted.
   * @returns The resolved world point and direction, or a stale result.
   */
  export function resolveAutoMovieDrawingFeature(
    environment: IAutoMovieBuiltEnvironment,
    feature: IAutoMovieDrawingFeature,
    design: IAutoMovieDrawingDesignIndex = indexAutoMovieDrawingDesign(
      environment,
      drawingPartDemand(environment, [], [feature]),
    ),
  ): IAutoMovieDrawingFeatureResolution {
    return resolveDrawingFeature(environment, feature, design);
  }
  /**
   * Round page coordinates to the drawing grid and normalize negative zero.
   *
   * @param point Page point in metres.
   * @returns A new page point on the grid.
   */
  export function roundAutoMovieDrawingPoint(
    point: IAutoMovieDrawingPoint,
  ): IAutoMovieDrawingPoint {
    return roundDrawingPoint(point);
  }
  /**
   * Round to `AutoMovieEngineDrawingDecimals` places.
   *
   * Halfway values round toward positive infinity. Negative zero becomes zero.
   *
   * @param value Scalar in the drawing's units, usually metres or square
   *   metres.
   * @returns The value on the grid, never `-0`.
   */
  export function roundAutoMovieDrawingScalar(value: number): number {
    return roundDrawingScalar(value);
  }
  /**
   * Round world coordinates to the drawing grid and normalize negative zero.
   *
   * @param vector World vector or point.
   * @returns A new vector on the grid.
   */
  export function roundAutoMovieDrawingVector(
    vector: IAutoMovieVector3,
  ): IAutoMovieVector3 {
    return roundDrawingVector(vector);
  }
  /**
   * Section each included convex cell on the cut plane.
   *
   * A space has a finish only when its boundary realizers agree on one. Return
   * ordered regions and diagnostics for shell-defined, unbounded and faceted
   * volumes.
   *
   * @param props.environment The validated design.
   * @param props.frame The cut view's page basis.
   * @param props.design Index of `environment`.
   * @param props.spaces Spaces the view includes, or `null` for every space.
   * @returns The regions and the counts and ids behind the section gaps.
   */
  export function sectionAutoMovieDrawingSpaces(
    props: IAutoMovieSectionDrawingSpaces.IProps,
  ): IAutoMovieSectionDrawingSpaces.IResult {
    return sectionDrawingSpaces(props);
  }
  /**
   * Transform triangles by a column-major affine matrix.
   *
   * Preserve corner and input order. A negative determinant reverses the
   * apparent facing.
   *
   * @param matrix Column-major affine matrix of sixteen numbers.
   * @param triangles Triangles in the matrix's source frame.
   * @returns New triangles in the matrix's target frame, in input order.
   */
  export function transformAutoMovieDrawingTriangles(
    matrix: readonly number[],
    triangles: readonly IAutoMovieDrawingTriangle[],
  ): IAutoMovieDrawingTriangle[] {
    return transformDrawingTriangles(matrix, triangles);
  }
  /**
   * Ear-clip a simple planar ring into counter-clockwise index triples.
   *
   * Accept either winding. Reports a finding when the ring has too few corners
   * or lacks one unambiguous interior.
   *
   * @param polygon Simple ring in a planar frame, either winding.
   * @returns `n - 2` triples of indices into `polygon`, each wound
   *   counter-clockwise.
   */
  export function triangulateAutoMoviePolygon(
    polygon: readonly IAutoMoviePlanarPoint[],
  ): IAutoMovieResult<[number, number, number][], IAutoMovieGeometryError, null> {
    return triangulatePolygon(polygon);
  }
}
