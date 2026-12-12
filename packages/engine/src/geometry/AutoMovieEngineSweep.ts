import {
  IAutoMovieMesh,
  type IAutoMovieBoneBuffer,
  type IAutoMovieCompileSweepFeature,
  type IAutoMovieCompileSweepFeatureOutput,
  type IAutoMovieCompileSweepGuideOutput,
  type IAutoMovieFitSubdivisionLimit,
  type IAutoMovieHoldSurfaceGirths,
  type IAutoMovieInterpolateMonotone,
  type IAutoMovieInterpolateSpline,
  type IAutoMovieLocateSurfaceCoordinate,
  type IAutoMovieLocateSurfaceVertices,
  type IAutoMovieLocateSweepPoint,
  type IAutoMovieMapSurfaceTier,
  type IAutoMovieMeshSweep,
  type IAutoMovieOrientSweep,
  type IAutoMovieParameterizeSweepSection,
  type IAutoMoviePlanSurfaceRigPatches,
  type IAutoMoviePlanSurfaceRigPatchesOutput,
  type IAutoMoviePoseSurfaceNetwork,
  type IAutoMoviePoseSweep,
  type IAutoMoviePrepareSurfaceConstruction,
  type IAutoMoviePreserveSweepVolume,
  type IAutoMovieResolvedBone,
  type IAutoMovieRigSurfaceBridge,
  type IAutoMovieRigSurfaceCurve,
  type IAutoMovieRigSurfaceNetwork,
  type IAutoMovieRigSweep,
  type IAutoMovieSampleParameterSweep,
  type IAutoMovieSampleSurfaceNetwork,
  type IAutoMovieSampleSweepSection,
  type IAutoMovieSolveSubdivisionLimit,
  type IAutoMovieSubdivisionParameter,
  type IAutoMovieSubdivisionStencil,
  type IAutoMovieSurfaceCage,
  type IAutoMovieSurfaceConstruction,
  type IAutoMovieSurfaceCoordinate,
  type IAutoMovieSurfaceCurveRig,
  type IAutoMovieSurfaceLayout,
  type IAutoMovieSurfaceLocation,
  type IAutoMovieSurfaceNetwork,
  type IAutoMovieSurfaceRegistry,
  type IAutoMovieSurfaceRig,
  type IAutoMovieSweep,
  type IAutoMovieSweepOrientation,
  type IAutoMovieSweepPath,
  type IAutoMovieSweepRig,
  type IAutoMovieSweepSection,
  type IAutoMovieSweepSectionRadial,
  type IAutoMovieSweepSpine,
  type IAutoMovieSweepSurface,
  type IAutoMovieGeometryError,
  type IAutoMovieResult,
  type IAutoMovieSweepTransport,
} from "@automovie/interface";

import { bufferBones as bufferBonesImplementation } from "../internal/mesh-sweep/bufferBones";
import { checkSweepFeature as checkSweepFeatureImplementation } from "../internal/mesh-sweep/checkSweepFeature";
import { compileSweep as compileSweepImplementation } from "../internal/mesh-sweep/compileSweep";
import { compileSweepFeature as compileSweepFeatureImplementation } from "../internal/mesh-sweep/compileSweepFeature";
import { compileSweepGuide as compileSweepGuideImplementation } from "../internal/mesh-sweep/compileSweepGuide";
import { compileSweepProfile as compileSweepProfileImplementation } from "../internal/mesh-sweep/compileSweepProfile";
import { frameSweepSpine as frameSweepSpineImplementation } from "../internal/mesh-sweep/frameSweepSpine";
import { interpolateMonotone as interpolateMonotoneImplementation } from "../internal/mesh-sweep/interpolateMonotone";
import { interpolateSpline as interpolateSplineImplementation } from "../internal/mesh-sweep/interpolateSpline";
import { loadSweepSpine as loadSweepSpineImplementation } from "../internal/mesh-sweep/loadSweepSpine";
import { locateSweepPoint as locateSweepPointImplementation } from "../internal/mesh-sweep/locateSweepPoint";
import { meshSweep as meshSweepImplementation } from "../internal/mesh-sweep/meshSweep";
import { orientSweep as orientSweepImplementation } from "../internal/mesh-sweep/orientSweep";
import { parameterizeSweepSection as parameterizeSweepSectionImplementation } from "../internal/mesh-sweep/parameterizeSweepSection";
import { pathSweepTransport as pathSweepTransportImplementation } from "../internal/mesh-sweep/pathSweepTransport";
import { poseSweep as poseSweepImplementation } from "../internal/mesh-sweep/poseSweep";
import { rigSweep as rigSweepImplementation } from "../internal/mesh-sweep/rigSweep";
import { sampleParameterSweep as sampleParameterSweepImplementation } from "../internal/mesh-sweep/sampleParameterSweep";
import { sampleSweepSection as sampleSweepSectionImplementation } from "../internal/mesh-sweep/sampleSweepSection";
import { transportSweepSpine as transportSweepSpineImplementation } from "../internal/mesh-sweep/transportSweepSpine";
import { fitSubdivisionLimit as fitSubdivisionLimitImplementation } from "../internal/subdivision-limit/fitSubdivisionLimit";
import { solveSubdivisionLimit as solveSubdivisionLimitImplementation } from "../internal/subdivision-limit/solveSubdivisionLimit";
import { stencilSubdivisionLimit as stencilSubdivisionLimitImplementation } from "../internal/subdivision-limit/stencilSubdivisionLimit";
import { holdSurfaceGirths as holdSurfaceGirthsImplementation } from "../internal/surface-rig/holdSurfaceGirths";
import { layoutSurfacePatches as layoutSurfacePatchesImplementation } from "../internal/surface-rig/layoutSurfacePatches";
import { layoutSurfaceTransition as layoutSurfaceTransitionImplementation } from "../internal/surface-rig/layoutSurfaceTransition";
import { locateSurfaceCoordinate as locateSurfaceCoordinateImplementation } from "../internal/surface-rig/locateSurfaceCoordinate";
import { locateSurfaceVertices as locateSurfaceVerticesImplementation } from "../internal/surface-rig/locateSurfaceVertices";
import { mapSurfaceTier as mapSurfaceTierImplementation } from "../internal/surface-rig/mapSurfaceTier";
import { planSurfaceRigPatches as planSurfaceRigPatchesImplementation } from "../internal/surface-rig/planSurfaceRigPatches";
import { poseSurfaceNetwork as poseSurfaceNetworkImplementation } from "../internal/surface-rig/poseSurfaceNetwork";
import { prepareSurfaceConstruction as prepareSurfaceConstructionImplementation } from "../internal/surface-rig/prepareSurfaceConstruction";
import { reachSurfaceCell as reachSurfaceCellImplementation } from "../internal/surface-rig/reachSurfaceCell";
import { registerSurfaceVertices as registerSurfaceVerticesImplementation } from "../internal/surface-rig/registerSurfaceVertices";
import { rigSurfaceBridge as rigSurfaceBridgeImplementation } from "../internal/surface-rig/rigSurfaceBridge";
import { rigSurfaceCoons as rigSurfaceCoonsImplementation } from "../internal/surface-rig/rigSurfaceCoons";
import { rigSurfaceCurve as rigSurfaceCurveImplementation } from "../internal/surface-rig/rigSurfaceCurve";
import { rigSurfaceNetwork as rigSurfaceNetworkImplementation } from "../internal/surface-rig/rigSurfaceNetwork";
import { sampleSurfaceNetwork as sampleSurfaceNetworkImplementation } from "../internal/surface-rig/sampleSurfaceNetwork";
import { integrateSweepVolume as integrateSweepVolumeImplementation } from "../internal/sweep-volume/integrateSweepVolume";
import { measureSweepVolume as measureSweepVolumeImplementation } from "../internal/sweep-volume/measureSweepVolume";
import { momentSweepSections as momentSweepSectionsImplementation } from "../internal/sweep-volume/momentSweepSections";
import { preserveSweepVolume as preserveSweepVolumeImplementation } from "../internal/sweep-volume/preserveSweepVolume";
import { settleSweepVolume as settleSweepVolumeImplementation } from "../internal/sweep-volume/settleSweepVolume";

/** Public operations for Auto Movie Engine Sweep. */
export namespace AutoMovieEngineSweep {
  /**
   * Admit a finite sweep displacement feature.
   *
   * Require positive width, at least two points, in-domain points and one
   * value mode. Refusal names the indexed feature.
   *
   * @param f The feature, only read
   * @param index Its index for diagnostics
   * @throws Error for a non-positive width, fewer than two points,
   *   out-of-domain points or mixed value modes
   */
  export function checkSweepFeature(
    f: IAutoMovieSweep.IFeature,
    index: number,
  ): void {
    return checkSweepFeatureImplementation(f, index);
  }

  /**
   * Compile a guide's wrapped angle and positive radius profile.
   *
   * An invalid profile or radius query throws.
   *
   * @param guide Authored guide, read without mutation
   * @param index Its index for refusal diagnostics
   * @returns A wrapped angle and compiled positive radius query
   * @throws Error for an invalid profile or profile query
   */
  export function compileSweepGuide(
    guide: IAutoMovieSweep.IGuide,
    index: number,
  ): IAutoMovieCompileSweepGuideOutput {
    return compileSweepGuideImplementation(guide, index);
  }

  /**
   * Compile a positive radius or scale over the full spine.
   *
   * Require increasing knots spanning `0` to `1`. Refuse invalid data and
   * nonpositive or nonfinite spline queries.
   *
   * @param entries Positive values on increasing knots from u 0 to 1
   * @param what The owning guide or scale's diagnostic name
   * @returns The compiled profile, refusing a non-positive query result
   * @throws Error for a profile that does not span the spine, invalid
   *   knot/value data or an invalid queried result
   */
  export function compileSweepProfile(
    entries: readonly IAutoMovieSweep.IKnot[],
    what: string,
  ): (u: number) => number {
    return compileSweepProfileImplementation(entries, what);
  }

  /**
   * Lay out the sweep rig's sweep, transition, Coons and bridge blocks.
   *
   * Preserve vertex registration order and cell reaches. Bind bridge probes
   * after cell resolution and before sealing. Invalid or overlapping patches,
   * duplicate names and incompatible sides or loops throw.
   *
   * @param props Network, registry and the rig's shared edge/sweep evaluators
   * @returns The checked patch layout and the blend-control vertex indices
   * @throws Error for duplicate names, invalid patch ranges or counts,
   *   incompatible sides or loops, or overlapping patches
   */
  export function planSurfaceRigPatches(
    props: IAutoMoviePlanSurfaceRigPatches.IProps,
  ): IAutoMoviePlanSurfaceRigPatchesOutput {
    return planSurfaceRigPatchesImplementation(props);
  }

  /**
   * Register observation writers and read them after the final rest solve.
   *
   * Observations preserve cage topology and sampling cells. Curves use the
   * patch-boundary rig, and features use the compiled domain path. The reader
   * yields owned polylines once. Invalid segment counts and refused sweeps or
   * curves throw.
   *
   * @param props Network, shared rig lookups and optional segment counts
   * @returns A one-use reader producing caller-owned rest polylines; subsequent
   *   reads and requests without counts return an empty array
   * @throws Error for missing, invalid or unknown counts or any sweep/curve
   *   refusal
   */
  export function prepareSurfaceConstruction(
    props: IAutoMoviePrepareSurfaceConstruction.IProps,
  ): () => IAutoMovieSurfaceConstruction[] {
    return prepareSurfaceConstructionImplementation(props);
  }

  /**
   * Bind an in-place scale writer to a sealed sweep rig.
   *
   * Update shared orientation before writing scales. Settle to the authored
   * rest volume using prepared section moments. Apply the network's girth
   * corrections afterward.
   *
   * @param props.surface The immutable compiled authored sweep, metre units
   * @param props.orientation Current shared pose frames, updated before this
   *   writer
   * @param props.joints Which authored station indices are joints
   * @param props.scaleU Sealed registered scale parameters along u
   * @param props.girth Shared radial correction factors, refreshed in place by
   *   the owning rig
   * @param props.scales Receives the final scale per registered slot
   * @param props.writeFrame The rig's packed-frame serializer used during
   *   compilation
   * @returns A pose writer that updates the supplied scale buffer in place
   */
  export function preserveSweepVolume(
    props: IAutoMoviePreserveSweepVolume.IProps,
  ): () => void {
    return preserveSweepVolumeImplementation(props);
  }

  /**
   * Read a sample's neighbouring cell reaches on one axis.
   *
   * An absent reach is infinite. Negative steps reverse below and above.
   *
   * @param step Signed spacing between adjacent samples
   * @param first Whether this is the first sample
   * @param last Whether this is the last sample
   * @returns Below and above spacing; negative steps reverse the end roles
   */
  export function reachSurfaceCell(
    step: number,
    first: boolean,
    last: boolean,
  ): [number, number] {
    return reachSurfaceCellImplementation(step, first, last);
  }

  /**
   * Bind a fixed-cell writer for parameter-corresponding sweep sections.
   *
   * Average signed coordinates before world placement, applying the scale
   * inside the axial average. Coordinates are in model metres. Rejection of
   * invalid or unrepresentable reaches, weights or coordinates leaves the
   * output untouched.
   *
   * @param props The compiled unscaled surface, fixed footprint and live rig
   *   views
   * @returns The allocation-free writer in model metres
   * @throws Error for invalid or unrepresentable cell reaches/weights, scale
   *   products, signed means or world coordinates; write failures preserve the
   *   output buffer.
   */
  export function sampleParameterSweep(
    props: IAutoMovieSampleParameterSweep.IProps,
  ): (out: Float64Array, offset: number) => void {
    return sampleParameterSweepImplementation(props);
  }

  /**
   * Sample a surface network's rest control cage at one tier.
   *
   * Limit fitting defaults to enabled. Apply {@link rigSurfaceNetwork}'s
   * topology and refusals. For repeated posing, prepare the rig once.
   *
   * @param props.network The network, only read.
   * @param props.tier The tier to sample.
   * @param props.fit Whether to fit controls to the limit surface; omitted,
   *   true.
   * @returns The cage, its targets, coordinates, patch grids and rings.
   * @throws Error as `rigSurfaceNetwork` documents.
   */
  export function sampleSurfaceNetwork(
    props: IAutoMovieSampleSurfaceNetwork.IProps,
  ): IAutoMovieSurfaceCage {
    return sampleSurfaceNetworkImplementation(props);
  }

  /**
   * Sample positive radii in metres at evenly spaced polar angles.
   *
   * Start at section +X and advance counterclockwise. Require at least three
   * samples, and a section that winds counterclockwise around its origin. The
   * finite star-shape check can miss changes between probes.
   *
   * @param props.section The section, only read.
   * @param props.count Number of angles, an integer of at least 3.
   * @returns Radii in metres, one per angle, all positive.
   * @throws Error when the count is not an integer of at least 3, the section's
   *   numbers are out of range, or the curve passes through its origin, winds
   *   clockwise or is not star-shaped about it.
   */
  export function sampleSweepSection(
    props: IAutoMovieSampleSweepSection.IProps,
  ): number[] {
    return sampleSweepSectionImplementation(props);
  }

  /**
   * Prepare rest-to-pose motion buffers.
   *
   * Before the first update and after reset, copy points and directions
   * without changing their bits.
   *
   * @param rest Bones at rest, from `resolvePose` of an empty pose; only read.
   * @returns The buffer, every motion the identity until updated.
   */
  export function bufferBones(
    rest: readonly IAutoMovieResolvedBone[],
  ): IAutoMovieBoneBuffer {
    return bufferBonesImplementation(rest);
  }

  /**
   * Compile an evaluable sweep in metres.
   *
   * Direction correspondence is the default. Guides use Gordon's 1969
   * interpolation and override stations where they disagree. Features apply
   * before the scale profile. Parameter correspondence preserves loops and
   * rejects guides and features.
   *
   * The spine supplies the section frame, with station rotations interpolated
   * and held beyond their knots. The surface retains the authored sweep.
   * Rejected features, profiles, station data and nonpositive or nonfinite
   * queries throw.
   *
   * @param sweep The sweep, only read and retained by the returned surface.
   * @returns The compiled surface.
   * @throws Error when the spine is refused by `frameSweepSpine`, a section by
   *   `sampleSweepSection`, a station, guide or feature is out of range or
   *   unordered, or two guides share a direction; and, when a row is first
   *   evaluated, when a profile, guide, feature or scale query is non-positive
   *   or not finite.
   */
  export function compileSweep(sweep: IAutoMovieSweep): IAutoMovieSweepSurface {
    return compileSweepImplementation(sweep);
  }

  /**
   * Compile a sweep feature's smooth path and radial displacement.
   *
   * Use the centripetal Catmull-Rom curve of Yuksel, Schaefer and Keyser
   * (2011). The domain distance uses spine length and pre-feature radius in
   * metres. The local search can miss the nearest point. The band vanishes
   * with continuous curvature at its width.
   *
   * @param feature The feature, validated, only read.
   * @param scale The spine's length and the sweep's mean radius, metres, which
   *   set the knot spacing.
   * @returns The shared path in domain coordinates and the displacement at
   *   `u` and `angle`, given the local radius, spine length and pre-feature
   *   radius.
   */
  export function compileSweepFeature(
    feature: IAutoMovieSweep.IFeature,
    scale: IAutoMovieCompileSweepFeature.IScale,
  ): IAutoMovieCompileSweepFeatureOutput {
    return compileSweepFeatureImplementation(feature, scale);
  }

  /**
   * Fit quad controls to Catmull-Clark limit targets.
   *
   * Use consistent manifold quads and one packed target per vertex. Pinned
   * controls keep their targets. Return the largest unpinned residual after
   * the extent-scaled tolerance or iteration limit. Invalid indices, isolated
   * vertices and invalid boundary valences throw.
   *
   * The limit stencil follows Halstead, Kass and DeRose (1993).
   *
   * @param props.faces Quads as four vertex indices, a manifold with consistent
   *   winding; only read.
   * @param props.targets Packed target points `[x, y, z, ...]`, one per vertex;
   *   only read.
   * @param props.pinned Whether each vertex keeps its target as its control
   *   position; omitted, none.
   * @returns The packed control positions and the largest remaining residual of
   *   an unpinned vertex, in the targets' unit.
   * @throws Error when a face is not a quad, an index is out of range, a vertex
   *   belongs to no face, or a vertex has other than zero or two boundary
   *   edges.
   */
  export function fitSubdivisionLimit(
    props: IAutoMovieFitSubdivisionLimit.IProps,
  ): IAutoMovieFitSubdivisionLimit.IResult {
    return fitSubdivisionLimitImplementation(props);
  }

  /**
   * Compile a spine curve, tangent and rotation-minimizing frames.
   *
   * Use centripetal Catmull-Rom interpolation from Yuksel, Schaefer and Keyser
   * (2011) and the double-reflection transport of Wang, Juttler, Zheng and Liu
   * (2008). Authored end tangents set direction.
   *
   * @param spine The spine, only read.
   * @returns The compiled path or the finding at its unsupported control,
   *   tangent or start normal.
   */
  export function frameSweepSpine(
    spine: IAutoMovieSweepSpine,
  ): IAutoMovieResult<IAutoMovieSweepPath, IAutoMovieGeometryError, null> {
    return frameSweepSpineImplementation(spine);
  }

  /**
   * Solve radial factors for declared Catmull-Clark limit perimeters.
   *
   * Require each girth ring to run once around one sweep at a unique station,
   * with regular incident rows and a positive finite perimeter. Use Broyden's
   * joint solve with a `1e-9` tolerance and at most 24 fits. Invalid geometry,
   * unrepresentable updates and nonconvergence throw.
   *
   * @param props.network The network, only read.
   * @param props.rings Each ring's vertices in loop order, from the sampler.
   * @param props.faces The cage's quads, only read.
   * @param props.vertices Number of cage vertices.
   * @param props.sweepRig The rig of a sweep by name, sealed.
   * @param props.rest Evaluates the network at rest and writes the fitted
   *   control positions into `positions`.
   * @param props.positions Receives the rest control positions, `3 * vertices`
   *   numbers.
   * @throws Error when a girth ring's perimeter is not positive and finite, it
   *   also has positions, it does not run once round one sweep at one `u`, a
   *   vertex on or beside it is not a regular interior vertex, two rings of one
   *   sweep share a `u`, a measured perimeter is non-positive or non-finite, a
   *   computed step is non-finite, no representable progress is possible, or
   *   the solve does not converge.
   */
  export function holdSurfaceGirths(
    props: IAutoMovieHoldSurfaceGirths.IProps,
  ): void {
    return holdSurfaceGirthsImplementation(props);
  }

  /**
   * Integrate cubic metres from section moments, scales and frames.
   *
   * Use three moments and one midpoint scale per step, and twelve frame
   * components per half step including both endpoints. Self-intersections
   * count overlapping volume more than once.
   *
   * @param moments Area, `M_x`, `M_y` per step, `3 n` numbers; only read.
   * @param scales Scale at each step's midpoint, `n` numbers; only read.
   * @param frames Frames at `u = j / (2 n)` for `j` from 0 to `2 n`, twelve
   *   numbers each as `IAutoMovieSweepTransport.frame` writes them; only read.
   * @returns Cubic metres.
   */
  export function integrateSweepVolume(
    moments: Float64Array,
    scales: Float64Array,
    frames: Float64Array,
  ): number {
    return integrateSweepVolumeImplementation(moments, scales, frames);
  }

  /**
   * Build a shape-preserving cubic interpolant using Fritsch and Carlson
   * (1980).
   *
   * Open knots extend flat and periodic knots wrap across the seam. A single
   * knot gives a constant. Empty, nonfinite or unordered knots, mismatched
   * values and an invalid period throw.
   *
   * @param props.knots Abscissae, finite and strictly increasing.
   * @param props.values Ordinates, one per knot, finite.
   * @param props.period Repeat length of a periodic curve; omitted, the curve
   *   is open.
   * @returns The interpolant, which evaluates in constant time after a binary
   *   search over the knots.
   * @throws Error when the knots are empty, unsorted or not finite, the values
   *   do not match them, or a period does not exceed the knot span.
   */
  export function interpolateMonotone(
    props: IAutoMovieInterpolateMonotone.IProps,
  ): (x: number) => number {
    return interpolateMonotoneImplementation(props);
  }

  /**
   * Build a C2 spline under tension with a sampled overshoot policy.
   *
   * The scan does not bound extrema, and positive knots can yield negative
   * values. Open knots extend flat and periodic knots wrap. Empty, nonfinite
   * or unordered knots, mismatched values and an invalid period throw.
   *
   * @param props.knots Abscissae, finite and strictly increasing.
   * @param props.values Ordinates, one per knot, finite.
   * @param props.period Repeat length of a periodic curve; omitted, the curve
   *   is open.
   * @returns The interpolant, which evaluates after a binary search over the
   *   knots.
   * @throws Error when the knots are empty, unsorted or not finite, the values
   *   do not match them, or a period does not exceed the knot span.
   */
  export function interpolateSpline(
    props: IAutoMovieInterpolateSpline.IProps,
  ): (x: number) => number {
    return interpolateSplineImplementation(props);
  }

  /**
   * Write regular or explicit quad cage patches.
   *
   * Preserve order, weld wrapped geometry and keep separate seam UV slots.
   * Validate the entire patch and directed UV endpoints before appending
   * buffers.
   */
  export function layoutSurfacePatches(
    network: IAutoMovieSurfaceNetwork,
  ): IAutoMovieSurfaceLayout {
    return layoutSurfacePatchesImplementation(network);
  }

  /**
   * Lay out a quad band between two sweep resolutions.
   *
   * Use positive integer dimensions and at most a two-to-one column ratio.
   * Unequal counts must differ by an even number. Quads use counterclockwise
   * patch coordinates from the `t = 0` ring to `t = 1`.
   *
   * @param start Columns at `t` 0, a positive integer.
   * @param end Columns at `t` 1, a positive integer.
   * @param rows Rows across the band, a positive integer.
   * @returns Quads as four corners in patch coordinates, counterclockwise with
   *   `s` right and `t` up.
   * @throws Error when a count is not a positive integer, the column counts
   *   differ by an odd number, or the finer is more than twice the coarser.
   */
  export function layoutSurfaceTransition(
    start: number,
    end: number,
    rows: number,
  ): Array<
    [
      Pick<IAutoMovieSurfaceCoordinate, "s" | "t">,
      Pick<IAutoMovieSurfaceCoordinate, "s" | "t">,
      Pick<IAutoMovieSurfaceCoordinate, "s" | "t">,
      Pick<IAutoMovieSurfaceCoordinate, "s" | "t">,
    ]
  > {
    return layoutSurfaceTransitionImplementation(start, end, rows);
  }

  /**
   * Prepare a spine transport from the authored path.
   *
   * The frame table is optional. Refusals locate an inadmissible tangent or
   * transport premise on the authored spine.
   *
   * @param spine The spine, only read.
   * @param frames Whether the transport builds its frame table.
   * @returns The updated transport or the originating geometry finding.
   */
  export function loadSweepSpine(
    spine: IAutoMovieSweepSpine,
    frames: boolean,
  ): IAutoMovieResult<IAutoMovieSweepTransport, IAutoMovieGeometryError, null> {
    return loadSweepSpineImplementation(spine, frames);
  }

  /**
   * Resolve a normalized patch coordinate to its cage face.
   *
   * Regular grids select a row-major slot. A transition uses the first
   * admissible bilinear inverse in patch order. Singular or folded faces do
   * not supply an address.
   */
  export function locateSurfaceCoordinate(
    props: IAutoMovieLocateSurfaceCoordinate.IProps,
  ): IAutoMovieSubdivisionParameter {
    return locateSurfaceCoordinateImplementation(props);
  }

  /**
   * Resolve incident-face addresses to stable network coordinates.
   *
   * The network and cage must list the same patches in order. Require finite
   * corners from one patch per quad. Keep vertex order, with an empty result
   * for empty input.
   */
  export function locateSurfaceVertices(
    props: IAutoMovieLocateSurfaceVertices.IProps,
  ): IAutoMovieSurfaceLocation[] {
    return locateSurfaceVerticesImplementation(props);
  }

  /**
   * Locate a point relative to a direction-correspondence sweep.
   *
   * Return the spine parameter, polar turn and signed radial offset in metres.
   * The sampled plane search can miss roots and then uses the nearer end
   * plane. Parameter correspondence throws.
   *
   * @param props.surface The compiled sweep, only read.
   * @param props.point The point, metres.
   * @returns `u`, the spine parameter of the section plane holding the point, 0
   *   to 1; `v`, the point's polar direction in that plane, a turn from 0 to 1;
   *   and `offset`, its distance outside the surface along that direction in
   *   metres, negative inside.
   * @throws Error when correspondence is parameter.
   */
  export function locateSweepPoint(
    props: IAutoMovieLocateSweepPoint.IProps,
  ): IAutoMovieLocateSweepPoint.IResult {
    return locateSweepPointImplementation(props);
  }

  /**
   * Transfer a quad-local address between tiers of one network.
   *
   * Use the shared patch list and bilinear patch coordinates. Reject
   * out-of-range faces, coordinates outside `[0, 1]`, or incompatible tiers.
   *
   * @param props.from The tier the point is bound to, only read.
   * @param props.to The tier to carry it to, only read.
   * @param props.at The point on `from`: a face index and quad-local
   *   coordinates in 0 to 1.
   * @returns The point on `to`, and its surface coordinate.
   * @throws Error when the face is out of range, the local coordinates leave 0
   *   to 1, or the two cages have different patch lists.
   */
  export function mapSurfaceTier(
    props: IAutoMovieMapSurfaceTier.IProps,
  ): IAutoMovieMapSurfaceTier.IResult {
    return mapSurfaceTierImplementation(props);
  }

  /**
   * Measure sweep volume in cubic metres between end sections.
   *
   * Extend Hyun et al. (2005), Section 3.1, with section first moments for
   * off-centre profiles. Self-intersections count overlapping volume more than
   * once.
   *
   * @param surface A compiled sweep, only read.
   * @returns Cubic metres.
   */
  export function measureSweepVolume(surface: IAutoMovieSweepSurface): number {
    return measureSweepVolumeImplementation(surface);
  }

  /**
   * Triangulate a sweep with normals and metric UVs.
   *
   * Rows default to spine-point chord shares. Parameter-corresponding polygons
   * retain their corners, and other loops default to 32 samples. Caps and flat
   * shading are enabled by default.
   *
   * The author controls self-intersection.
   *
   * @param props.sweep The sweep, only read.
   * @param props.rows Spine parameters of the rings, at least two, strictly
   *   increasing from 0 to 1; omitted, the spine points' chord-length shares.
   * @param props.columns Points per loop for a section that is not a polygon
   *   under parameter correspondence, at least 3; omitted, 32.
   * @param props.caps Whether to close both ends; omitted, true.
   * @param props.shading `flat` or `smooth`; omitted, `flat`.
   * @returns A new mesh with normals and metric UVs, or a chart or ring finding.
   * @throws Error when a section kernel cannot evaluate, or cap triangulation
   *   cannot find a numerical bridge or ear.
   */
  export function meshSweep(
    props: IAutoMovieMeshSweep.IProps,
  ): IAutoMovieResult<IAutoMovieMesh, IAutoMovieGeometryError, null> {
    return meshSweepImplementation(props);
  }

  /**
   * Prepare unscaled section areas and first moments.
   *
   * Read the midpoints of 400 axial steps. Each row gives area in square
   * metres and moments in cubic metres.
   *
   * @param surface A compiled sweep, only read.
   * @returns Area, `M_x` and `M_y` per step, `3 * 400` numbers in square and
   *   cubic metres.
   */
  export function momentSweepSections(
    surface: IAutoMovieSweepSurface,
  ): Float64Array {
    return momentSweepSectionsImplementation(surface);
  }

  /**
   * Prepare in-place station rotations for the sweep's section planes.
   *
   * Use the transported frame or the fixed start basis. Added turns
   * interpolate as in Hyun et al. (2005) and hold beyond the end stations.
   *
   * @param props.transport The spine's transport, with frames; only read.
   * @param props.knots The stations' `at`, strictly increasing; only read.
   * @param props.fixed Whether the carried frame keeps the first frame's axes.
   * @returns The orientation, every station without a rotation until written.
   */
  export function orientSweep(
    props: IAutoMovieOrientSweep.IProps,
  ): IAutoMovieSweepOrientation {
    return orientSweepImplementation(props);
  }

  /**
   * Parameterize a retained section curve on the wrapped interval `[0, 1)`.
   *
   * Each segment occupies an equal parameter span. Use the uniform cubic basis
   * of Piegl and Tiller (1997) for B-splines. Reject radial sections, invalid
   * half-axes or exponents, and invalid point counts.
   *
   * @param section The section, only read and retained by the returned closure.
   * @returns The point at a parameter, and the number of segments.
   * @throws Error when a superellipse half-axis is not positive or an exponent
   *   lies outside 1 to 20, or a B-spline or polygon has fewer than three
   *   points, or a Bezier curve's point count is not a positive multiple of
   *   three.
   */
  export function parameterizeSweepSection(
    section: Exclude<IAutoMovieSweepSection, IAutoMovieSweepSectionRadial>,
  ): IAutoMovieParameterizeSweepSection.IResult {
    return parameterizeSweepSectionImplementation(section);
  }

  /**
   * Expose an updated, framed transport as a path reader.
   *
   * Queries see later updates to the retained transport. Length is captured at
   * wrapping.
   *
   * @param transport An updated transport with frames, retained.
   * @returns The path.
   */
  export function pathSweepTransport(
    transport: IAutoMovieSweepTransport,
  ): IAutoMovieSweepPath {
    return pathSweepTransportImplementation(transport);
  }

  /**
   * Pose bound sweeps and move free geometry with its assigned bones.
   *
   * Keep topology, names and tier counts. Unbound geometry stays at rest.
   * Volume preservation defaults to false. Unknown bindings or rejected sweeps
   * throw.
   *
   * @param props.network The rest network, only read.
   * @param props.bindings Bones by name for its sweeps, free nodes, curves and
   *   rings; omitted entries stay at rest.
   * @param props.rest Bones at rest.
   * @param props.posed The same bones posed.
   * @param props.preserveVolume Passed to every sweep's posing; omitted, false.
   * @returns The posed network, a new record.
   * @throws Error when a binding names an unknown sweep, node, curve or ring,
   *   or a sweep's posing refuses.
   */
  export function poseSurfaceNetwork(
    props: IAutoMoviePoseSurfaceNetwork.IProps,
  ): IAutoMovieSurfaceNetwork {
    return poseSurfaceNetworkImplementation(props);
  }

  /**
   * Pose a sweep's spine and section frames with their assigned bones.
   *
   * Use the sweep deformation of Hyun et al. (2005). A two-bone joint takes
   * the midpoint rotation. Optional volume preservation adjusts joint scales
   * after features. Source sections are shared.
   *
   * Missing bones, mismatched bindings and rejected rest sweeps throw.
   *
   * @param props.sweep The rest sweep, only read.
   * @param props.binding Bones of its spine points and stations.
   * @param props.rest Bones at rest.
   * @param props.posed The same bones posed.
   * @param props.preserveVolume Whether to rescale joint sections to the rest
   *   volume; omitted, false.
   * @returns The posed sweep, a new record sharing the rest sweep's sections.
   * @throws Error when the binding does not align with the sweep, a bone is
   *   missing, or the rest sweep is refused by `compileSweep`.
   */
  export function poseSweep(
    props: IAutoMoviePoseSweep.IProps,
  ): IAutoMovieSweep {
    return poseSweepImplementation(props);
  }

  /**
   * Register one writer slot per surface identity.
   *
   * Keep the finest reach on each sampled side and bind dependent writers at
   * finalization. Preserve registration order. Registration or binding after
   * finalization and repeat finalization throw.
   *
   * @param sweepRig The rig of a sweep by name.
   * @returns The empty registry.
   */
  export function registerSurfaceVertices(
    sweepRig: (name: string) => IAutoMovieSweepRig,
  ): IAutoMovieSurfaceRegistry {
    return registerSurfaceVerticesImplementation(sweepRig);
  }

  /**
   * Bind an in-place cubic-Hermite bridge interior writer.
   *
   * Join corresponding loop points and scale tangent length by tension times
   * chord. Read loop vertices from the same buffer the writer fills.
   *
   * @param props.from The first loop's points, in order; their `sweep` and
   *   `curve` decide directions.
   * @param props.to The second loop's points, the same count.
   * @param props.fromIndex Vertex index of each first-loop point.
   * @param props.toIndex Vertex index of each second-loop point.
   * @param props.fromRule The first loop's tangent rule.
   * @param props.toRule The second loop's tangent rule.
   * @param props.probes Probe slot of each sweep point of both loops, first
   *   loop then second, -1 for a curve point.
   * @param props.rows Faces along each column.
   * @param props.tension Tangent length over chord length.
   * @param props.interior Vertex index of row `j` of column `k` at
   *   `k * (rows - 1) + j - 1`.
   * @returns The writer, which reads the loops' vertices and writes the
   *   interior into the same buffer.
   */
  export function rigSurfaceBridge(
    props: IAutoMovieRigSurfaceBridge.IProps,
  ): (targets: Float64Array) => void {
    return rigSurfaceBridgeImplementation(props);
  }

  /**
   * Bind an in-place Coons interior writer from four patch sides.
   *
   * Use row-major grid addresses and the blend of Coons (1967). Read
   * boundaries from the same buffer the writer fills.
   *
   * @param grid Vertex indices by row `j` from 0 to `rows` and column `i` from
   *   0 to `columns`, boundary and interior; only read.
   * @returns The writer, which reads the boundary vertices and writes the
   *   interior into the same buffer.
   */
  export function rigSurfaceCoons(
    grid: number[][],
  ): (targets: Float64Array) => void {
    return rigSurfaceCoonsImplementation(grid);
  }

  /**
   * Compile a network curve for per-pose evaluation.
   *
   * At sweep endpoints use the local tangent plane. Bound through points and
   * direction references follow their bone. Refuse a normal approach or
   * invalid spine transport during update.
   *
   * @param props.name The curve's name, for diagnostics.
   * @param props.curve The curve, only read.
   * @param props.from The start node.
   * @param props.to The end node.
   * @param props.bone Bone index of the through points, normal and direction,
   *   or -1 for none.
   * @param props.bones The rig's bone motions, or null for a rig without bones.
   * @returns The curve's rig.
   * @throws Error from `update` when the curve meets a sweep along its normal
   *   or the spline is refused by `transportSweepSpine`.
   */
  export function rigSurfaceCurve(
    props: IAutoMovieRigSurfaceCurve.IProps,
  ): IAutoMovieSurfaceCurveRig {
    return rigSurfaceCurveImplementation(props);
  }

  /**
   * Compile a tier's rest cage and fixed topology for repeated posing.
   *
   * Weld by stable identity and use each corner's finest incident cell reach.
   * Fit limit targets by default while retaining pins and blend controls.
   * Bindings require rest bones. Observation-only samples leave the cage
   * unchanged.
   *
   * Reject unknown or repeated names, invalid counts, incompatible or
   * overlapping patches, unresolved bindings and failed rest fits.
   *
   * @param props.network The network, only read; its sweeps are retained
   *   through their rigs.
   * @param props.tier The tier to sample.
   * @param props.fit Whether to fit controls to the limit surface; omitted,
   *   true.
   * @param props.bindings Bones by name for sweeps, free nodes, curves and
   *   rings; omitted, none.
   * @param props.rest Bones at rest, required with bindings.
   * @param props.construction Optional rest construction sample counts;
   *   inspection uses raw sweep observation writers and the actual regenerated
   *   network curves after the girth solve; these are separate evaluation
   *   stages.
   * @param props.preserveVolume Whether bound sweeps keep their rest volume at
   *   joint stations; omitted, false.
   * @returns The rig.
   * @throws Error when a name is unknown or repeated, a binding names nothing
   *   in the network or comes without rest bones, a count is not a positive
   *   integer, a curve meets a sweep along its normal, a patch's opposite sides
   *   differ in count or its sides do not close, a bridge's loops differ in
   *   count or name points no patch made, a ring's positions do not match its
   *   loop, patches overlap, or the rest fit does not converge.
   */
  export function rigSurfaceNetwork(
    props: IAutoMovieRigSurfaceNetwork.IProps,
  ): IAutoMovieSurfaceRig {
    return rigSurfaceNetworkImplementation(props);
  }

  /**
   * Prepare a sweep rig open for sample registration.
   *
   * Bind shapes before sealing and update posed frames in place. Cartesian
   * cells average signed coordinates. Apply girth after optional volume
   * settlement. Unrepresentable updates or samples throw without publishing
   * invalid values.
   *
   * Invalid sweeps or bindings, negative probe reaches and registration after
   * sealing throw.
   *
   * @param props.sweep The sweep, only read and retained through its compiled
   *   surface.
   * @param props.binding Bone indices of its spine points and stations, as
   *   `IAutoMovieSweepBinding` names them; omitted, the sweep stays at rest.
   * @param props.preserveVolume Whether posing restores the rest volume at
   *   joint stations.
   * @returns The rig, open for registration.
   * @throws Error when `compileSweep` refuses the sweep, the binding does not
   *   align with it, a slot is registered after `seal`, or a probe cell is
   *   negative; and from `pose` whatever the spine transport refuses.
   */
  export function rigSweep(
    props: IAutoMovieRigSweep.IProps,
  ): IAutoMovieSweepRig {
    return rigSweepImplementation(props);
  }

  /**
   * Estimate the scale that brings a posed sweep to its rest volume.
   *
   * Use the secant adjustment of Hyun et al. (2005), Section 4.4, with factors
   * at least `0.1`. Return the last trial at the `1e-6` volume tolerance, a
   * stalled result, or the iteration limit.
   *
   * @param target The rest volume, cubic metres.
   * @param volume The posed volume at a joint factor.
   * @returns The last factor tried.
   */
  export function settleSweepVolume(
    target: number,
    volume: (factor: number) => number,
  ): number {
    return settleSweepVolumeImplementation(target, volume);
  }

  /**
   * Fit Catmull-Clark controls in place while keeping pinned targets.
   *
   * Overwrite the caller's scratch and positions. Return the largest free
   * residual in target units after 2,000 sweeps or the extent-scaled
   * tolerance. Return zero when all targets are held.
   *
   * @param props.stencil Limit stencils of the cage; only read.
   * @param props.targets Packed targets `[x, y, z, ...]`; only read.
   * @param props.free 1 for each vertex to solve, 0 for one held at its target;
   *   only read.
   * @param props.positions Receives the controls, `3 * count` numbers.
   * @param props.scratch A second buffer of the same length, overwritten.
   * @returns The largest remaining residual of a free vertex, in the targets'
   *   unit; 0 when none is free.
   */
  export function solveSubdivisionLimit(
    props: IAutoMovieSolveSubdivisionLimit.IProps,
  ): number {
    return solveSubdivisionLimitImplementation(props);
  }

  /**
   * Prepare Catmull-Clark limit stencils for a consistently wound quad cage.
   *
   * Use the interior rule of Halstead, Kass and DeRose (1993) and the boundary
   * cubic B-spline rule. Invalid quad indices, isolated vertices and boundary
   * valences other than zero or two throw.
   *
   * @param faces Quads as four vertex indices, a manifold with consistent
   *   winding; only read.
   * @param count Number of vertices.
   * @returns The stencils.
   * @throws Error when a face is not a quad, an index is out of range, a vertex
   *   belongs to no face, or a vertex has other than zero or two boundary
   *   edges.
   */
  export function stencilSubdivisionLimit(
    faces: ReadonlyArray<readonly number[]>,
    count: number,
  ): IAutoMovieSubdivisionStencil {
    return stencilSubdivisionLimitImplementation(faces, count);
  }

  /**
   * Allocate a spine transport for at least two points.
   *
   * Use centripetal Catmull-Rom from Yuksel, Schaefer and Keyser (2011) and
   * optional double-reflection frames from Wang, Juttler, Zheng and Liu
   * (2008). Degenerate geometry or nonfinite input throws on update.
   *
   * @param count Number of spine points, at least two.
   * @param frames Whether to build the frame table; a curve sampled for points
   *   only omits it.
   * @returns The transport, its arrays zero until written.
   * @throws Error when `count` is below two; and from `update` when a point,
   *   the normal or an end tangent is not finite, two consecutive points
   *   coincide, the path reverses at a point, the normal is parallel to the
   *   first tangent, or the tangent vanishes somewhere on the path.
   */
  export function transportSweepSpine(
    count: number,
    frames: boolean,
  ): IAutoMovieSweepTransport {
    return transportSweepSpineImplementation(count, frames);
  }
}
