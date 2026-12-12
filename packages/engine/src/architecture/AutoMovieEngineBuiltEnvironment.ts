import type {
  IAutoMovieBoundaryWallCut,
  IAutoMovieBuildingObservationCensus,
  IAutoMovieBuiltBoundary,
  IAutoMovieBuiltConnector,
  IAutoMovieBuiltElement,
  IAutoMovieBuiltEnvelopeCorner,
  IAutoMovieBuiltEnvelopeFace,
  IAutoMovieBuiltEnvironment,
  IAutoMovieBuiltEnvironmentPlacementBounds,
  IAutoMovieBuiltEnvironmentPlacementOverlap,
  IAutoMovieBuiltEnvironmentPlacementOverlapSweep,
  IAutoMovieBuiltEnvironmentSupportStatus,
  IAutoMovieBuiltEnvironmentSupportSweep,
  IAutoMovieBuiltPopulation,
  IAutoMovieBuiltSpace,
  IAutoMovieConnectorCarriagePlacement,
  IAutoMovieConnectorGeometry,
  IAutoMovieConnectorSectionAt,
  IAutoMovieConvexSpaceCell,
  IAutoMovieInstanceSetDesign,
  IAutoMovieModel,
  IAutoMovieOpeningPanelPlacement,
  IAutoMovieOpeningSweep,
  IAutoMoviePlanarPoint,
  IAutoMovieSpaceObservationStation,
  IAutoMovieSpaceShell,
  IAutoMovieSubjectBox,
  IAutoMovieVector3,
  IAutoMovieViolationAppendSink,
} from "@automovie/interface";

import {
  connectorCarriagePlacements as connectorCarriagePlacementsImplementation,
} from "../internal/built-connector/connectorCarriagePlacements";
import {
  connectorGeometry as connectorGeometryImplementation,
} from "../internal/built-connector/connectorGeometry";
import {
  connectorSection as connectorSectionImplementation,
} from "../internal/built-connector/connectorSection";
import {
  connectorSectionAt as connectorSectionAtImplementation,
} from "../internal/built-connector/connectorSectionAt";
import {
  connectorStops as connectorStopsImplementation,
} from "../internal/built-connector/connectorStops";
import {
  boundaryWallCut as boundaryWallCutImplementation,
} from "../internal/built-envelope/boundaryWallCut";
import {
  envelopeFaceCorners as envelopeFaceCornersImplementation,
} from "../internal/built-envelope/envelopeFaceCorners";
import {
  environmentBuildingCensus as environmentBuildingCensusImplementation,
} from "../internal/built-envelope/environmentBuildingCensus";
import {
  environmentBuildingOfSpace as environmentBuildingOfSpaceImplementation,
} from "../internal/built-envelope/environmentBuildingOfSpace";
import {
  environmentEnvelopeCorners as environmentEnvelopeCornersImplementation,
} from "../internal/built-envelope/environmentEnvelopeCorners";
import {
  environmentEnvelopeFaces as environmentEnvelopeFacesImplementation,
} from "../internal/built-envelope/environmentEnvelopeFaces";
import {
  environmentWorldMatrices as environmentWorldMatricesImplementation,
} from "../internal/built-operation/environmentWorldMatrices";
import {
  openingPanelPlacements as openingPanelPlacementsImplementation,
} from "../internal/built-operation/openingPanelPlacements";
import {
  openingSweepEnvelope as openingSweepEnvelopeImplementation,
} from "../internal/built-operation/openingSweepEnvelope";
import {
  outlineIsClosed as outlineIsClosedImplementation,
} from "../internal/built-outline/outlineIsClosed";
import {
  environmentElementBounds as environmentElementBoundsImplementation,
} from "../internal/built-placement/environmentElementBounds";
import {
  environmentElementPartBounds as environmentElementPartBoundsImplementation,
} from "../internal/built-placement/environmentElementPartBounds";
import {
  environmentPartBoxes as environmentPartBoxesImplementation,
} from "../internal/built-placement/environmentPartBoxes";
import {
  environmentPlacementBounds as environmentPlacementBoundsImplementation,
} from "../internal/built-placement/environmentPlacementBounds";
import {
  environmentPlacementOverlap as environmentPlacementOverlapImplementation,
} from "../internal/built-placement/environmentPlacementOverlap";
import {
  environmentPlacementOverlapSweep as environmentPlacementOverlapSweepImplementation,
} from "../internal/built-placement/environmentPlacementOverlapSweep";
import {
  environmentSpaceContentBounds as environmentSpaceContentBoundsImplementation,
} from "../internal/built-placement/environmentSpaceContentBounds";
import {
  environmentSpacesContentBounds as environmentSpacesContentBoundsImplementation,
} from "../internal/built-placement/environmentSpacesContentBounds";
import {
  footprintsOverlap as footprintsOverlapImplementation,
} from "../internal/built-placement/footprintsOverlap";
import {
  instanceSetPlacementBounds as instanceSetPlacementBoundsImplementation,
} from "../internal/built-placement/instanceSetPlacementBounds";
import {
  placedPartBoxes as placedPartBoxesImplementation,
} from "../internal/built-placement/placedPartBoxes";
import {
  prepareSpaceObservationStations,
} from "../internal/built-space-observation/prepareSpaceObservationStations";
import {
  builtSpaceContainsPoint,
} from "../internal/built-space-volume/builtSpaceContainsPoint";
import {
  builtSpaceIsConvex,
} from "../internal/built-space-volume/builtSpaceIsConvex";
import {
  builtSpaceStatesVolume,
} from "../internal/built-space-volume/builtSpaceStatesVolume";
import {
  builtSpaceSubtree,
} from "../internal/built-space-volume/builtSpaceSubtree";
import {
  enumerateConvexCellVertices,
} from "../internal/built-space-volume/enumerateConvexCellVertices";
import {
  environmentContainsPoint as environmentContainsPointImplementation,
} from "../internal/built-space-volume/environmentContainsPoint";
import {
  prepareBuiltSpaceContainment,
} from "../internal/built-space-volume/prepareBuiltSpaceContainment";
import {
  prepareEnvironmentContainsPoint as prepareEnvironmentContainsPointInternal,
} from "../internal/built-space-volume/prepareEnvironmentContainsPoint";
import {
  readBuiltSpaceVolumeBounds,
} from "../internal/built-space-volume/readBuiltSpaceVolumeBounds";
import {
  signedBuiltSpaceShellVolume,
} from "../internal/built-space-volume/signedBuiltSpaceShellVolume";
import {
  environmentSupportStatus as environmentSupportStatusImplementation,
} from "../internal/built-support/environmentSupportStatus";
import {
  environmentSupportSweep as environmentSupportSweepImplementation,
} from "../internal/built-support/environmentSupportSweep";
import {
  elementSubtree as elementSubtreeImplementation,
} from "../internal/built-topology/elementSubtree";
import {
  environmentAdjacentSpaces as environmentAdjacentSpacesImplementation,
} from "../internal/built-topology/environmentAdjacentSpaces";
import {
  environmentDescendantSpaces as environmentDescendantSpacesImplementation,
} from "../internal/built-topology/environmentDescendantSpaces";
import {
  environmentSpaceBoundaries as environmentSpaceBoundariesImplementation,
} from "../internal/built-topology/environmentSpaceBoundaries";
import {
  environmentSpaceConnectors as environmentSpaceConnectorsImplementation,
} from "../internal/built-topology/environmentSpaceConnectors";
import {
  environmentSpaceFidelity as environmentSpaceFidelityImplementation,
} from "../internal/built-topology/environmentSpaceFidelity";
import {
  environmentSpaceNodes as environmentSpaceNodesImplementation,
} from "../internal/built-topology/environmentSpaceNodes";
import {
  environmentSpacePopulations as environmentSpacePopulationsImplementation,
} from "../internal/built-topology/environmentSpacePopulations";
import {
  environmentSpaceSurfaces as environmentSpaceSurfacesImplementation,
} from "../internal/built-topology/environmentSpaceSurfaces";
import {
  environmentUnclaimedElements as environmentUnclaimedElementsImplementation,
} from "../internal/built-topology/environmentUnclaimedElements";
import {
  boundWorldPoints,
} from "../internal/world-point-bounds/boundWorldPoints";

/** Public operations for Auto Movie Engine Built Environment. */
export namespace AutoMovieEngineBuiltEnvironment {
  /**
   * Lower a declared boundary face into a rectangular wall cut.
   *
   * Use profile hull bounds as rectangular void proxies. Their positions are
   * measured in metres from the panel's lower-left corner, in record order. An
   * unknown boundary or absent face throws.
   */
  export function boundaryWallCut(
    environment: IAutoMovieBuiltEnvironment,
    boundaryId: string,
  ): IAutoMovieBoundaryWallCut {
    return boundaryWallCutImplementation(environment, boundaryId);
  }

  /**
   * Place one connector's carriages in world space and authored order.
   *
   * Default to the current state. A named state applies to every operation
   * declaring it, with unmatched operations at rest. Return an empty list for
   * an absent operation. Missing connectors, states or carriage elements
   * throw.
   */
  export function connectorCarriagePlacements(
    environment: IAutoMovieBuiltEnvironment,
    connectorId: string,
    stateId?: string,
  ): IAutoMovieConnectorCarriagePlacement[] {
    return connectorCarriagePlacementsImplementation(
      environment,
      connectorId,
      stateId,
    );
  }

  /**
   * Measure traversal geometry and locate stations along the route.
   *
   * Rise is signed Y displacement, run is XZ length, and length is measured in
   * 3D, all in metres. Use arc-length fractions and preserve authored facing,
   * or `null` . Unknown connectors, short routes and zero length throw.
   */
  export function connectorGeometry(
    environment: IAutoMovieBuiltEnvironment,
    connectorId: string,
  ): IAutoMovieConnectorGeometry {
    return connectorGeometryImplementation(environment, connectorId);
  }

  /**
   * Read a connector's constant or piecewise-linear section in metres.
   *
   * Return `null` for an incomplete constant section. Varying sections hold
   * after the last station and extend the first segment before the first
   * station. The caller owns fraction validation.
   */
  export function connectorSection(
    connector: IAutoMovieBuiltConnector,
    at: number,
  ): IAutoMovieConnectorSectionAt | null {
    return connectorSectionImplementation(connector, at);
  }

  /**
   * Read a connector section in metres at one arc-length fraction.
   *
   * The width and headroom interpolate between authored stations. An unknown
   * connector, absent section or fraction outside `[0, 1]` throws.
   */
  export function connectorSectionAt(
    environment: IAutoMovieBuiltEnvironment,
    connectorId: string,
    at: number,
  ): IAutoMovieConnectorSectionAt {
    return connectorSectionAtImplementation(environment, connectorId, at);
  }

  /** Read a connector's endpoints and landings in authored route order. */
  export function connectorStops(
    connector: IAutoMovieBuiltConnector,
  ): string[] {
    return connectorStopsImplementation(connector);
  }

  /**
   * Enumerate a convex cell's finite corners in first plane-triple order.
   *
   * Normalize the half-spaces first. An unbounded cell contributes only the finite vertices its constraints establish.
   */
  export function convexCellVertices(
    cell: IAutoMovieConvexSpaceCell,
  ): IAutoMovieVector3[] {
    return enumerateConvexCellVertices(cell);
  }

  /**
   * Visit roots and descendants breadth-first in discovery order.
   *
   * Include unknown roots. Visit each ID once, including in a cycle.
   *
   * @param elements Every element of one environment.
   * @param roots Element ids to start from.
   * @returns The roots and all their descendants.
   */
  export function elementSubtree(
    elements: readonly IAutoMovieBuiltElement[],
    roots: readonly string[],
  ): string[] {
    return elementSubtreeImplementation(elements, roots);
  }

  /**
   * Estimate corner locations among placed facade faces.
   *
   * Pair nonparallel facades of one building within the thicker separation and
   * slack. Approximate nearest vertex-pair midpoints set location; negligible
   * probes omit unreadable pairs. Results sort by ID and do not establish
   * shared edges.
   */
  export function envelopeFaceCorners(
    faces: readonly IAutoMovieBuiltEnvelopeFace[],
  ): IAutoMovieBuiltEnvelopeCorner[] {
    return envelopeFaceCornersImplementation(faces);
  }

  /**
   * Find spaces joined directly by boundaries or connectors.
   *
   * Match exact stops and boundary sides. One-way connections reach later
   * stops only. Deduplicate in discovery order, boundaries first. An unknown
   * space throws.
   */
  export function environmentAdjacentSpaces(
    environment: IAutoMovieBuiltEnvironment,
    spaceId: string,
  ): string[] {
    return environmentAdjacentSpacesImplementation(environment, spaceId);
  }

  /**
   * Collect each building's envelope and traversal topology.
   *
   * Include exposed-boundary openings, descendants with declared volume and
   * connectors serving any descendant. Sort IDs by code unit. Unknown root or
   * unowned exposed space throws.
   */
  export function environmentBuildingCensus(
    environment: IAutoMovieBuiltEnvironment,
  ): IAutoMovieBuildingObservationCensus[] {
    return environmentBuildingCensusImplementation(environment);
  }

  /**
   * Find the building whose root is nearest in the space's ancestor chain.
   *
   * Include the space itself when checking roots. An unknown or unowned space
   * throws.
   */
  export function environmentBuildingOfSpace(
    environment: IAutoMovieBuiltEnvironment,
    spaceId: string,
  ): string {
    return environmentBuildingOfSpaceImplementation(environment, spaceId);
  }

  /**
   * Test a world point against a space and its descendants' declared volumes.
   *
   * A subtree without volume contains nothing. An unknown space throws.
   */
  export function environmentContainsPoint(
    environment: IAutoMovieBuiltEnvironment,
    spaceId: string,
    point: IAutoMovieVector3,
  ): boolean {
    return environmentContainsPointImplementation(environment, spaceId, point);
  }

  /** Prepare containment in a fixed logical space and its descendants. */
  export function prepareEnvironmentContainsPoint(
    environment: IAutoMovieBuiltEnvironment,
    spaceId: string,
  ): (point: IAutoMovieVector3) => boolean {
    return prepareEnvironmentContainsPointInternal(environment, spaceId);
  }

  /**
   * List a logical space and its descendants in code-unit order.
   *
   * An unknown space throws.
   */
  export function environmentDescendantSpaces(
    environment: IAutoMovieBuiltEnvironment,
    spaceId: string,
  ): string[] {
    return environmentDescendantSpacesImplementation(environment, spaceId);
  }

  /**
   * Bound one named element's static placed CPU geometry.
   *
   * Union its part boxes at the current operating state. Missing or
   * transform-only elements return `null` . Skinning, animation, external
   * geometry and GPU rounding are outside the measurement.
   */
  export function environmentElementBounds(
    environment: IAutoMovieBuiltEnvironment,
    elementId: string,
  ): IAutoMovieSubjectBox | null {
    return environmentElementBoundsImplementation(environment, elementId);
  }

  /**
   * Bound one element's static placed CPU geometry, part by part.
   *
   * Missing or transform-only elements return `null` . Use the batch query for
   * multiple elements. Skinning, animation, external geometry and GPU rounding
   * are outside the measurement.
   */
  export function environmentElementPartBounds(
    environment: IAutoMovieBuiltEnvironment,
    elementId: string,
  ): IAutoMovieSubjectBox[] | null {
    return environmentElementPartBoundsImplementation(environment, elementId);
  }

  /**
   * Estimate meetings of exposed facades of one building.
   *
   * Use nearby vertex pairs and probe-oriented normals. Results sort by paired
   * boundary ID. The proxy does not establish a shared edge or exact
   * intersection. An unowned exposed space throws.
   */
  export function environmentEnvelopeCorners(
    environment: IAutoMovieBuiltEnvironment,
  ): IAutoMovieBuiltEnvelopeCorner[] {
    return environmentEnvelopeCornersImplementation(environment);
  }

  /**
   * Place exposed boundary faces of building units in world space.
   *
   * A boundary is exposed when it separates exactly one declared space. Flip
   * authored +Z if the positive centroid probe is inside. Sort by boundary ID.
   * An unowned exposed space throws.
   */
  export function environmentEnvelopeFaces(
    environment: IAutoMovieBuiltEnvironment,
  ): IAutoMovieBuiltEnvelopeFace[] {
    return environmentEnvelopeFacesImplementation(environment);
  }

  /**
   * Prepare part boxes for all elements at their current operating states.
   *
   * Entries follow element order. Transform-only entries are `undefined` .
   * Model-bearing entries without available vertices use a world-origin point.
   * Later edits do not change the snapshot.
   */
  export function environmentPartBoxes(
    environment: IAutoMovieBuiltEnvironment,
  ): (IAutoMovieSubjectBox[] | undefined)[] {
    return environmentPartBoxesImplementation(environment);
  }

  /**
   * Bound one element or compact population in world space.
   *
   * Use static CPU part geometry and keep population envelopes compact. A
   * missing or transform-only body returns `null` ; unavailable element
   * geometry uses its world origin. An inadmissible population layout
   * produces its original findings and a null bound.
   */
  export function environmentPlacementBounds(
    props: IAutoMovieBuiltEnvironmentPlacementBounds.IProps,
  ): ReturnType<typeof environmentPlacementBoundsImplementation> {
    return environmentPlacementBoundsImplementation(props);
  }

  /**
   * Compare two named bodies using their axis-aligned part-box proxies.
   *
   * Keep population operands compact. Exact face-only contact of positive
   * extents does not overlap. Interior point or plane proxies can overlap.
   * Unresolved operands are reported by side. Box overlap does not prove mesh
   * intersection.
   */
  export function environmentPlacementOverlap(
    props: IAutoMovieBuiltEnvironmentPlacementOverlap.IProps,
  ): ReturnType<typeof environmentPlacementOverlapImplementation> {
    return environmentPlacementOverlapImplementation(props);
  }

  /**
   * Find positive-volume overlaps among placed part-box proxies.
   *
   * Population envelopes can include empty space. Report cubic metres and the
   * share of the smaller body's summed part volume, capped at one. Sort by
   * descending share and volume. A population that cannot be placed remains
   * unresolved beside the measured bodies and its original findings.
   */
  export function environmentPlacementOverlapSweep(
    props: IAutoMovieBuiltEnvironmentPlacementOverlapSweep.IProps,
  ): ReturnType<typeof environmentPlacementOverlapSweepImplementation> {
    return environmentPlacementOverlapSweepImplementation(props);
  }

  /**
   * Read the exact boundary records for one logical space.
   *
   * Preserve record identity and order. Descendant boundaries are excluded. An
   * unknown space throws.
   */
  export function environmentSpaceBoundaries(
    environment: IAutoMovieBuiltEnvironment,
    spaceId: string,
  ): IAutoMovieBuiltBoundary[] {
    return environmentSpaceBoundariesImplementation(environment, spaceId);
  }

  /**
   * Read connectors stopping in one logical space.
   *
   * Match endpoints and landings exactly without searching descendants.
   * Preserve record identity and order. An unknown space throws.
   */
  export function environmentSpaceConnectors(
    environment: IAutoMovieBuiltEnvironment,
    spaceId: string,
  ): IAutoMovieBuiltConnector[] {
    return environmentSpaceConnectorsImplementation(environment, spaceId);
  }

  /**
   * Bound staged contents in a space and its descendants.
   *
   * Fold static element part boxes and compact population envelopes using
   * current operating states. The result measures content proxies and does not
   * establish room containment or visibility.
   */
  export function environmentSpaceContentBounds(
    environment: IAutoMovieBuiltEnvironment,
    spaceId: string,
  ): ReturnType<typeof environmentSpaceContentBoundsImplementation> {
    return environmentSpaceContentBoundsImplementation(environment, spaceId);
  }

  /** Measure contents for several spaces in one staging of the design. */
  export function environmentSpacesContentBounds(
    environment: IAutoMovieBuiltEnvironment,
    spaceIds: readonly string[],
  ): ReturnType<typeof environmentSpacesContentBoundsImplementation> {
    return environmentSpacesContentBoundsImplementation(environment, spaceIds);
  }

  /**
   * Fold each space's declared volume fidelity across its descendants.
   *
   * Return `unstated` without volume, `faceted` when any stated volume
   * declares approximation, and `exact` otherwise. This reads authored claims.
   * An unknown space throws.
   */
  export function environmentSpaceFidelity(
    environment: IAutoMovieBuiltEnvironment,
    spaceId: string,
  ): "exact" | "faceted" | "unstated" {
    return environmentSpaceFidelityImplementation(environment, spaceId);
  }

  /**
   * Read staged element IDs and compact population owner IDs in a space
   * subtree.
   *
   * Group elements before populations in record order. Omit transform-only
   * elements. Use authored space assignment. An unknown space throws.
   *
   * @param environment Building record to read.
   * @param spaceId Logical space whose staged contents are named.
   * @returns Element node ids, then population owner ids.
   */
  export function environmentSpaceNodes(
    environment: IAutoMovieBuiltEnvironment,
    spaceId: string,
  ): string[] {
    return environmentSpaceNodesImplementation(environment, spaceId);
  }

  /**
   * Read compact populations authored in a space and its descendants.
   *
   * Preserve record identity and order. Membership follows the authored space
   * independently of member positions. An unknown space throws.
   *
   * @param environment Building record to read.
   * @param spaceId Logical space whose populations are reported.
   * @returns The population records the space or a descendant declares.
   */
  export function environmentSpacePopulations(
    environment: IAutoMovieBuiltEnvironment,
    spaceId: string,
  ): IAutoMovieBuiltPopulation[] {
    return environmentSpacePopulationsImplementation(environment, spaceId);
  }

  /**
   * Read support patches owned by a space and its descendants.
   *
   * Return owner space, surface ID and authored walkability in record order.
   * An unknown space throws.
   *
   * @param environment Building record to read.
   * @param spaceId Logical space whose support patches are reported.
   * @returns One entry per patch the space or a descendant owns.
   */
  export function environmentSpaceSurfaces(
    environment: IAutoMovieBuiltEnvironment,
    spaceId: string,
  ): IAutoMovieBuiltEnvironment.ISpaceSurface[] {
    return environmentSpaceSurfacesImplementation(environment, spaceId);
  }

  /**
   * Classify an authored bearing or suspension relation by placement probes.
   *
   * Both named bodies must resolve. The finite probes measure visual placement
   * and cannot certify continuous mesh contact. Negative contact tolerance
   * throws `RangeError` .
   *
   * @param props.environment Building record holding both sides.
   * @param props.query The subject, the claimed support, the relation kind and
   *   an optional tolerance.
   * @returns The verdict, the signed gap, the unresolved sides and both bases.
   */
  export function environmentSupportStatus(
    props: IAutoMovieBuiltEnvironmentSupportStatus.IProps,
  ): ReturnType<typeof environmentSupportStatusImplementation> {
    return environmentSupportStatusImplementation(props);
  }

  /**
   * Find placed bodies separated from their highest candidate support.
   *
   * Compare part-box footprints and select the highest admissible support top
   * below the underside plus tolerance. Report gaps and unresolved bodies.
   * Ground height and tolerance use metres.
   *
   * @param props.environment Building record to sweep.
   * @param props.groundY World height a body may rest on directly, in metres.
   * @param props.tolerance Contact slack in metres;
   *   `AutoMovieEngineSupportTolerance` when omitted.
   * @returns The counts, the floating bodies and the unresolved bodies.
   */
  export function environmentSupportSweep(
    props: IAutoMovieBuiltEnvironmentSupportSweep.IProps,
  ): ReturnType<typeof environmentSupportSweepImplementation> {
    return environmentSupportSweepImplementation(props);
  }

  /**
   * Read root node IDs with no logical-space assignment in record order.
   *
   * Use an admitted element hierarchy. An unassigned root may still have a
   * building owner.
   *
   * @param environment Building record to read.
   * @returns `<environment>/<element>` node ids of every root element with no
   *   space, in record order.
   */
  export function environmentUnclaimedElements(
    environment: IAutoMovieBuiltEnvironment,
  ): string[] {
    return environmentUnclaimedElementsImplementation(environment);
  }

  /**
   * Compose column-major world matrices in element order.
   *
   * Use the current state by default, or the requested state where declared.
   * Missing values retain rest placement. Use a resolvable acyclic parent
   * hierarchy.
   */
  export function environmentWorldMatrices(
    environment: IAutoMovieBuiltEnvironment,
    stateId?: IAutoMovieBuiltEnvironment.StateSelection,
  ): number[][] {
    return environmentWorldMatricesImplementation(environment, stateId);
  }

  /**
   * Test positive overlap of the boxes' XZ footprints.
   *
   * Edge or corner contact alone does not count.
   *
   * @param left One world box, in metres.
   * @param right The other world box, in metres.
   * @returns True when the two plan rectangles overlap with positive area.
   */
  export function footprintsOverlap(
    left: IAutoMovieSubjectBox,
    right: IAutoMovieSubjectBox,
  ): boolean {
    return footprintsOverlapImplementation(left, right);
  }

  /**
   * Enclose a compact instance set's prototype in world metres.
   *
   * Placement bounds may include gaps and ignore visibility variation.
   * Along-route layouts produce a finding because building scope cannot resolve production
   * routes. The first admission failure throws `RangeError` .
   *
   * @param set The population's instance-set design.
   * @param prototypeBounds The prototype's model-local box, in metres.
   * @returns A new world box enclosing every member the set can place.
   */
  export function instanceSetPlacementBounds(
    set: IAutoMovieInstanceSetDesign,
    prototypeBounds: IAutoMovieBuiltPopulation["prototypeBounds"],
  ): ReturnType<typeof instanceSetPlacementBoundsImplementation> {
    return instanceSetPlacementBoundsImplementation(set, prototypeBounds);
  }

  /**
   * Place an opening's panels in world space and authored order.
   *
   * Use the current state when omitted. Explicit state also affects ancestors
   * whose operation declares it. Return an empty list without an operation.
   * Unknown opening, state or panel element throws.
   *
   * @param environment Building record holding the opening.
   * @param openingId Id of the opening whose panels are placed.
   * @param stateId Operating state to answer for; the record's own when
   *   omitted.
   * @returns One placement per panel, in panel order.
   */
  export function openingPanelPlacements(
    environment: IAutoMovieBuiltEnvironment,
    openingId: string,
    stateId?: string,
  ): IAutoMovieOpeningPanelPlacement[] {
    return openingPanelPlacementsImplementation(
      environment,
      openingId,
      stateId,
    );
  }

  /**
   * Bound each opening panel's sweep at its ancestors' current placement.
   *
   * Return world-axis boxes in panel order without varying ancestors. Use
   * admitted finite travel containing rest. Invalid travel, missing panel
   * elements or an unknown opening throw.
   *
   * @param environment Building record holding the opening.
   * @param openingId Id of the opening whose panels are swept.
   * @returns One swept box per panel, in panel order.
   */
  export function openingSweepEnvelope(
    environment: IAutoMovieBuiltEnvironment,
    openingId: string,
  ): IAutoMovieOpeningSweep[] {
    return openingSweepEnvelopeImplementation(environment, openingId);
  }

  /**
   * Check the minimum corner count and spacing of a planar ring.
   *
   * Stop at the first failure. Compare successive corners, including the
   * closing pair, under `AutoMovieEngineBuiltPlanarEpsilon` .
   *
   * @param outline Closed ring of corners, in metres.
   * @param least Fewest corners the outline may have.
   * @param path Violation path of the outline.
   * @param label Name of the outline in the messages.
   * @param collector Sink that receives the violations.
   * @returns True when the outline passed every check.
   */
  export function outlineIsClosed(
    outline: readonly IAutoMoviePlanarPoint[],
    least: number,
    path: string,
    label: string,
    collector: IAutoMovieViolationAppendSink,
  ): boolean {
    return outlineIsClosedImplementation(
      outline,
      least,
      path,
      label,
      collector,
    );
  }

  /**
   * Bound a placed element's static CPU vertices per drawn part.
   *
   * Preserve part order and omit empty parts. If no vertices are available,
   * return a degenerate box at the element's world origin. Animated, skinned
   * and GPU results may require separate bounds.
   */
  export function placedPartBoxes(
    model: IAutoMovieModel | undefined,
    world: number[],
  ): IAutoMovieSubjectBox[] {
    return placedPartBoxesImplementation(model, world);
  }

  /**
   * Bound every supplied point with an owned world-axis box.
   *
   * Returns null for empty input and owns both resulting corners.
   */
  export function pointBounds(
    points: readonly IAutoMovieVector3[],
  ): IAutoMovieSubjectBox | null {
    return boundWorldPoints(points);
  }

  /**
   * Test one world point against a space's stated volume.
   *
   * Admits the boundary under the stated cell-plane or shell-winding tolerance.
   *
   * @param space Logical space whose stated volume is tested.
   * @param point World point, in metres.
   * @returns True when the point lies inside or on the stated volume.
   */
  export function spaceContainsPoint(
    space: IAutoMovieBuiltSpace,
    point: IAutoMovieVector3,
  ): boolean {
    return builtSpaceContainsPoint(space, point);
  }

  /**
   * Prepare an inclusive shell or half-space containment test.
   *
   * Shells use the mesh winding query. Cell limits use the shared per-plane slack.
   */
  export function prepareSpaceContainsPoint(
    space: IAutoMovieBuiltSpace,
  ): (point: IAutoMovieVector3) => boolean {
    return prepareBuiltSpaceContainment(space);
  }

  /**
   * Identify a shell-free space with exactly one half-space cell.
   *
   * @param space Logical space whose stated volume is classified.
   * @returns True only for a shell-less space with exactly one cell.
   */
  export function spaceIsConvex(space: IAutoMovieBuiltSpace): boolean {
    return builtSpaceIsConvex(space);
  }

  /**
   * Lay out a logical space's centre, corner and threshold observations.
   *
   * Station eyes clear the section boundary by 0.25 m and intersecting-height
   * obstacles by 0.3 m in plan. A corner or threshold can move at most 80%
   * toward the anchor. Unplaceable stations retain their ids and null poses.
   * A volume-less space returns no stations, and an unknown space throws.
   *
   * @param environment Building record holding the space.
   * @param spaceId Logical space to observe.
   * @param options The world boxes of the staged pieces the eyes must stay
   *   clear of; omitted, none.
   * @returns Eight interior stations plus one per opening on the space's
   *   boundaries, or none for a volume-less space.
   */
  export function spaceObservationStations(
    environment: IAutoMovieBuiltEnvironment,
    spaceId: string,
    options: IAutoMovieSpaceObservationStation.IOptions | undefined = undefined,
  ): IAutoMovieSpaceObservationStation[] {
    return prepareSpaceObservationStations(environment, spaceId, options);
  }

  /**
   * Measure the signed volume of an outward-wound triangle shell.
   *
   * Inward winding negates the result. Invalid triples and unfinished index groups are skipped.
   *
   * @param shell Closed triangle shell, in metres.
   * @returns Signed enclosed volume in cubic metres, positive for outward
   *   winding.
   */
  export function spaceShellVolume(shell: IAutoMovieSpaceShell): number {
    return signedBuiltSpaceShellVolume(shell);
  }

  /**
   * Identify a space with a declared cell or shell.
   *
   * Presence also counts an unbounded cell. Geometry validation owns closure.
   *
   * @param space Logical space to classify.
   * @returns True when the space states at least one cell or a shell.
   */
  export function spaceStatesVolume(space: IAutoMovieBuiltSpace): boolean {
    return builtSpaceStatesVolume(space);
  }

  /**
   * Visit a space ID and its descendants in breadth-first discovery order.
   *
   * Include the root ID even if undeclared.
   */
  export function spaceSubtree(
    spaces: readonly IAutoMovieBuiltSpace[],
    root: string,
  ): string[] {
    return builtSpaceSubtree(spaces, root);
  }

  /**
   * Bound the stated volume in world metres.
   *
   * Uses all listed shell vertices or the finite vertices of the stated cells.
   *
   * @param space Logical space whose stated volume is boxed.
   * @returns A new world box, or null when the space states no corner.
   */
  export function spaceVolumeBounds(
    space: IAutoMovieBuiltSpace,
  ): IAutoMovieSubjectBox | null {
    return readBuiltSpaceVolumeBounds(space);
  }
}
