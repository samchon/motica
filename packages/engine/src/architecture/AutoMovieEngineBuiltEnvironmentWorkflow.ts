import type {
  IAutoMovieSetPieceSupport,
  IAutoMovieBuiltConnector,
  IAutoMovieBuiltEnvironment,
  IAutoMovieBuiltOpening,
  IAutoMovieBuiltSpace,
  IAutoMovieConstraintError,
  IAutoMovieEnvironmentOpeningClearance,
  IAutoMovieEnvironmentSupportReport,
  IAutoMovieOpeningClearance,
  IAutoMoviePlanarPoint,
  IAutoMovieResolveBuiltPlacementBody,
  IAutoMovieResult,
  IAutoMovieSpace,
  IAutoMovieSubjectContribution,
  IAutoMovieViolationAppendSink,
} from "@automovie/interface";

import {
  requireConnector as requireConnectorImplementation,
} from "../internal/built-connector/requireConnector";
import {
  lowerBuiltEnvironment as lowerBuiltEnvironmentImplementation,
} from "../internal/built-lowering/lowerBuiltEnvironment";
import {
  environmentOpeningClearance as environmentOpeningClearanceImplementation,
} from "../internal/built-opening-clearance/environmentOpeningClearance";
import {
  appendRegionDefects as appendRegionDefectsImplementation,
} from "../internal/built-outline/appendRegionDefects";
import {
  resolvePlacementBody as resolvePlacementBodyImplementation,
} from "../internal/built-placement/resolvePlacementBody";
import {
  requireBuiltSpace,
} from "../internal/built-space-volume/requireBuiltSpace";
import {
  environmentSupportReport as environmentSupportReportImplementation,
} from "../internal/built-support/environmentSupportReport";
import {
  mergeSpaces as mergeAutoMovieSpacesImplementation,
} from "../internal/built-topology/mergeSpaces";
import {
  requireOpening as requireOpeningImplementation,
} from "../internal/built-topology/requireOpening";

/** Public operations for Auto Movie Engine Built Environment Workflow. */
export namespace AutoMovieEngineBuiltEnvironmentWorkflow {
  /**
   * Report a closed region an inside test cannot be run against.
   *
   * The authored contract requires non-negligible area and a simple ring; an
   * even-odd interpretation of self-crossing rings is outside it. A doubled
   * signed area of magnitude at most `AutoMovieEngineBuiltPlanarEpsilon` (1e-9)
   * gets one `range` finding. Otherwise a self-crossing/touching ring gets one
   * `type` finding, at `path`.
   *
   * @param region Closed ring to judge; for an opening, its arc-bounding hull.
   * @param path Violation path to report at.
   * @param label Name of the region in the messages.
   * @param collector Sink that receives the violations.
   */
  export function appendRegionDefects(
    region: readonly IAutoMoviePlanarPoint[],
    path: string,
    label: string,
    collector: IAutoMovieViolationAppendSink,
  ): void {
    return appendRegionDefectsImplementation(region, path, label, collector);
  }

  /**
   * Report where each building opening's moving leaf meets a staged set piece,
   * without refusing any.
   *
   * Every panel of every opening with an `operation` is swept over its whole
   * declared travel from the frame the building's current state gives its
   * parent, as `AutoMovieEngineBuiltEnvironment.openingSweepEnvelope` sweeps
   * it. A piece is its runtime model's rest extent carried through its staged
   * transform, read in plan as the convex hull of its eight corners over their
   * vertical range; a piece whose model has no rest extent is not measured. The
   * set pieces a building lowers itself to are skipped for its own panels,
   * because that building's overlap sweep owns them.
   *
   * A revolute panel whose world axis is vertical within 1e-9, under a panel
   * frame that is a rotation times a uniform scale, is measured `exact`: its
   * leaf turns about the hinge between the leaf's base and top, sweeping the
   * sector of radius `width` for a leaf hinged on its own edge. `blockedAt` is
   * the smallest turn from rest, in radians, at which the leaf first meets the
   * piece's plan hull while their height ranges meet. A prismatic panel whose
   * world axis is horizontal within 1e-9 is also `exact`, and its `blockedAt`
   * is the first contact distance in metres along its unit axis. In both,
   * touching counts as meeting, a leaf meeting the piece at rest gives `0`, and
   * of two contacts equally far from rest the positive travel is given. Every
   * other panel is judged `bounds`: its solved envelope box against the piece's
   * world box, with `blockedAt` null.
   *
   * Findings are ordered by building, opening, panel and node in code-unit
   * order, so the result does not depend on set or building order.
   *
   * @param props The staged set, runtime models and composed buildings.
   * @returns One finding per panel and staged piece that meet.
   */
  export function environmentOpeningClearance(
    props: IAutoMovieEnvironmentOpeningClearance.IProps,
  ): IAutoMovieOpeningClearance[] {
    return environmentOpeningClearanceImplementation(props);
  }

  /**
   * Report the support of every staged set piece of a composed environment,
   * without refusing any.
   *
   * Each piece's world box is its runtime model's rest extent carried through
   * its staged transform. Its candidate supports are the walkable surfaces of
   * the stage space and the faces the other pieces whose plan footprints share
   * area with it actually offer, all read by `propSupportGap`'s footprint
   * probes. A host offers its upward faces: the faces of its realized part
   * triangles whose outward unit normal, after the host's staged transform, has
   * a world Y component of at least 0.95. Within one part, coplanar triangles
   * within the tolerance form one face, whose plan region is the convex hull of
   * their vertices, so the hull bridges gaps between coplanar triangles of one
   * part, such as slats. A cup on a chair seat or a book on a bookcase shelf is
   * therefore judged against the seat or shelf rather than the host's whole box
   * top. Each model's geometry is realized once per report, and an imported
   * asset is read by its portable proxy geometry, as its rest extent is.
   *
   * The support is the highest candidate whose face is at most the underside
   * plus the tolerance, so a chair tucked under a table rests on the floor, and
   * a gap within the tolerance is `resting`. A piece that does not rest but
   * whose back face (its corners' least distance out along the mount's inward
   * normal) lies within the tolerance of its mounted wall is `wall-borne`. A
   * piece that is neither, but whose box top lies within the tolerance of
   * another piece's downward face over its footprint (a world normal Y of at
   * most -0.95), is `hanging` from the lowest such underside. Otherwise the
   * candidate nearest the underside judges the piece: `floating` over one below
   * it, `sunk` into one above it, so a crate pushed into a table top is sunk
   * against the top even with the floor under the table. Equal gaps choose a
   * walkable surface before a piece, then the lesser id, so the report does not
   * depend on set order.
   *
   * A prop with a declared placement is `declared`, a model with no rest extent
   * `unresolved`, and a piece with no candidate `floating` with no gap. The
   * bodies of each composed building take the verdict
   * `AutoMovieEngineBuiltEnvironment.environmentSupportSweep` gives that building alone at its placement
   * height: grounded and borne bodies rest, floating ones float with the
   * sweep's clearance and support, and unresolved ones stay unresolved. They
   * still offer their faces to the other pieces.
   *
   * @param props The staged set, runtime models, props, stage space, wall
   *   mounts, composed buildings and tolerance.
   * @returns One finding per staged piece, in set order.
   * @throws {RangeError} When the tolerance is negative.
   */
  export function environmentSupportReport(
    props: IAutoMovieEnvironmentSupportReport.IProps & { tolerance?: undefined },
  ): IAutoMovieEnvironmentSupportReport.IResult<IAutoMovieSetPieceSupport[]>;
  export function environmentSupportReport(
    props: IAutoMovieEnvironmentSupportReport.IProps,
  ): IAutoMovieEnvironmentSupportReport.IResult;
  export function environmentSupportReport(
    props: IAutoMovieEnvironmentSupportReport.IProps,
  ): IAutoMovieEnvironmentSupportReport.IResult {
    return environmentSupportReportImplementation(props);
  }

  /**
   * Lower one building record to ordinary subject contributions.
   *
   * Visible element transforms are composed parent-to-child and flattened into
   * world-space set pieces because staged scene nodes are world TRS. The
   * original hierarchy remains in `builtEnvironments` for spatial queries and
   * evidence.
   *
   * An opening's current operating state contributes its joint displacement
   * during lowering. A record without operations contributes no such
   * displacement; its authored transforms still compose through the hierarchy.
   *
   * A declared population leaves as the compact instance set it already is,
   * never expanded into set pieces. That is what makes the building the one
   * owner of its own repeated parts: the set the production world stages and
   * the set a space query measures are the same record, so no second copy of a
   * placement law can drift away from the first. The `instanceSets` key is
   * omitted rather than emitted empty when the record has no population, so
   * such a record merges exactly as it did before populations existed.
   *
   * Node ids are `<environment id>/<element id>` and stage space ids are
   * `<environment id>/<space id>`; only elements with a model become set
   * pieces, in element order. Each stage space carries its own surfaces in
   * record order and the walkable ids among them in the record's walkable
   * order. The returned contribution shares the environment's own model,
   * surface and population objects rather than copying them. Validation findings
   * retain the authored paths. Errors prevent the contribution from being built.
   *
   * @param environment Building record to lower.
   * @returns The contribution or null with the admission findings.
   */
  export function lowerBuiltEnvironment(
    environment: IAutoMovieBuiltEnvironment,
  ): IAutoMovieResult<IAutoMovieSubjectContribution, IAutoMovieConstraintError, null> {
    return lowerBuiltEnvironmentImplementation(environment);
  }

  /**
   * Merge several subject-owned support spaces into one stage space.
   *
   * Surfaces and walkable ids are concatenated in input order under the new
   * `id`; the input spaces' own ids are dropped. Nothing is renamed or
   * deduplicated, so a surface id two inputs share appears twice and is refused
   * by `validateSpace` when the merged space is validated. The surface objects
   * are shared with the inputs, not copied.
   *
   * @param id Id of the merged stage space.
   * @param spaces Spaces whose surfaces and walkable ids are combined.
   * @returns A new stage space holding every input's surfaces and walkable ids.
   */
  export function mergeAutoMovieSpaces(
    id: string,
    spaces: readonly IAutoMovieSpace[],
  ): IAutoMovieSpace {
    return mergeAutoMovieSpacesImplementation(id, spaces);
  }

  /**
   * The connector one id names, or a thrown `Error` naming both the environment
   * and the missing id.
   *
   * Every connector-addressed query refuses an undeclared id with this one
   * message. The first connector declared under the id is returned; duplicate
   * ids are a contradiction `validateBuiltEnvironment` refuses, not one this
   * lookup re-decides.
   */
  export function requireConnector(
    environment: IAutoMovieBuiltEnvironment,
    connectorId: string,
  ): IAutoMovieBuiltConnector {
    return requireConnectorImplementation(environment, connectorId);
  }

  /**
   * The opening one id names, or a thrown `Error` naming both the environment
   * and the missing id.
   *
   * Every opening-addressed query refuses an undeclared id with this one
   * message, because an empty answer would read as a real opening with no
   * operable panel. The first opening declared under the id is returned;
   * duplicate ids are a contradiction `validateBuiltEnvironment` refuses, not
   * one this lookup re-decides.
   *
   * @param environment Building record holding the opening.
   * @param openingId Id of the opening to resolve.
   * @returns The environment's own opening record, not a copy.
   */
  export function requireOpening(
    environment: IAutoMovieBuiltEnvironment,
    openingId: string,
  ): IAutoMovieBuiltOpening {
    return requireOpeningImplementation(environment, openingId);
  }

  /**
   * The logical space one id names, or a thrown `Error` naming both the
   * environment and the missing id.
   *
   * Every space-addressed query refuses an undeclared id with this one message,
   * because an id that resolves to nothing is the caller's mistake and an empty
   * answer would read as a real room holding nothing. The first space declared
   * under the id is returned; duplicate ids are a contradiction
   * `validateBuiltEnvironment` refuses, not one this lookup re-decides.
   */
  export function requireSpace(
    environment: IAutoMovieBuiltEnvironment,
    spaceId: string,
  ): IAutoMovieBuiltSpace {
    return requireBuiltSpace(environment, spaceId);
  }

  /**
   * Resolve one building element or population to its reported box and part-box
   * proxies, or null when unresolved.
   *
   * Element parts come from the supplied lookup, permitting one-element
   * measurement or a batch table. Their union has element-origin-point basis
   * when both corners are equal and element-geometry-bounds otherwise. A point
   * can arise from the world-origin fallback or genuine degenerate geometry.
   * Populations delegate to {@link AutoMovieEngineBuiltEnvironment.instanceSetPlacementBounds}: compact
   * layouts use an envelope law and explicit layouts fold stored transforms.
   * An inadmissible population supplies the original findings and a null
   * body.
   *
   * Null, undefined or empty part answers resolve to null; the existing part
   * lookups use them for undeclared or transform-only elements. An undeclared
   * population id also returns null.
   */
  export function resolvePlacementBody(
    props: IAutoMovieResolveBuiltPlacementBody.IProps,
  ): ReturnType<typeof resolvePlacementBodyImplementation> {
    return resolvePlacementBodyImplementation(props);
  }
}
