import {
  IAutoMovieAffordance,
  IAutoMovieBuiltBoundary,
  IAutoMovieBuiltEnvironment,
  IAutoMovieBuiltOpening,
  IAutoMovieBuiltSpace,
  IAutoMovieBuiltSurface,
  IAutoMovieClearanceBox,
  IAutoMoviePropBox,
  IAutoMoviePropRelationTarget,
  IAutoMoviePropSpec,
  IAutoMovieStageSetPiece,
  IAutoMovieTransform,
  IAutoMovieConstraintValidation,
  IAutoMovieVector3,
  type IAutoMovieFootprint,
  type IAutoMovieForgedProp,
  type IAutoMovieHeightSurface,
  type IAutoMoviePassageBlockage,
  type IAutoMoviePropAnchorFrame,
  type IAutoMoviePropBlockedPassages,
  type IAutoMoviePropClearanceBounds,
  type IAutoMoviePropOccupancyBounds,
  type IAutoMoviePropRelationTargetPropAffordance,
  type IAutoMoviePropRelationTargetSurface,
  type IAutoMoviePropSpaceContainsBounds,
  type IAutoMoviePropSupportFace,
  type IAutoMoviePropSupportGap,
  type IAutoMovieValidatePropPlacements,
  type IAutoMovieViolationCollector,
} from "@automovie/interface";

import { AutoMovieEngineBuiltEnvironment } from "../architecture/AutoMovieEngineBuiltEnvironment";
import { AutoMovieEngineBuiltEnvironmentWorkflow } from "../architecture/AutoMovieEngineBuiltEnvironmentWorkflow";
import type { Environments } from "../internal/prop-staging/Environments";
import type { GeometryEntry } from "../internal/prop-staging/GeometryEntry";
import type { IPlanPoint } from "../internal/prop-staging/IPlanPoint";
import type { IRegistryRecord } from "../internal/prop-staging/IRegistryRecord";
import type { Props } from "../internal/prop-staging/Props";
import { createPropPassageBlocker } from "../internal/prop-staging/createPropPassageBlocker";
import { elementFrame } from "../internal/prop-staging/elementFrame";
import { facePlane } from "../internal/prop-staging/facePlane";
import { gateArticulation } from "../internal/prop-staging/gateArticulation";
import { gateImportedAppearance } from "../internal/prop-staging/gateImportedAppearance";
import { indexBy } from "../internal/prop-staging/indexBy";
import { locatedEnvironment } from "../internal/prop-staging/locatedEnvironment";
import { preparePropSupportProbes } from "../internal/prop-staging/preparePropSupportProbes";
import { reportDuplicates } from "../internal/prop-staging/reportDuplicates";
import { transformOf } from "../internal/prop-staging/transformOf";
import { validatePlacement } from "../internal/prop-staging/validatePlacement";
import { validatePropPlacementGeometry } from "../internal/prop-staging/validatePropPlacementGeometry";
import { validatePropSupportCycles } from "../internal/prop-staging/validatePropSupportCycles";
import { prepareSurfaceGround } from "../internal/surface-ground/prepareSurfaceGround";
import { AutoMovieEngineMath } from "../math/AutoMovieEngineMath";
import { AutoMovieEngineMatrix4 } from "../math/AutoMovieEngineMatrix4";
import { AutoMovieEngineTransform } from "../math/AutoMovieEngineTransform";
import { AutoMovieEngineSpace } from "../space";
import { AutoMovieEngineModelValidation } from "../validation/AutoMovieEngineModelValidation";
import { AutoMovieEngineViolationCollector } from "../validation/AutoMovieEngineViolationCollector";
import { appendNested } from "../internal/validation-shared/appendNested";
import { toValidation } from "../internal/validation-shared/toValidation";
import { AutoMovieEngineFraming } from "./AutoMovieEngineFraming";
import { AutoMovieEngineStaging } from "./AutoMovieEngineStaging";

/** Forge props and measure their anchors, bounds, supports and placements. */
export namespace AutoMovieEngineProp {
  /**
   * The FORGE consumer's object side: accept a prop an agent authored as data
   * (crude primitive proxy, rich meaning: body, affordances, self-declared
   * articulation, D011), returning the spec itself on success or every
   * violation of the contracts below at once. {@link forgeCast} forges the
   * performers; this forges the things they hold, open, and stack.
   *
   * The model contract: `model.id` equals `node` (the staged scene joins on it,
   * as for a forged cast member); `origin` is `"generated"` unless the spec
   * names a `modelRef`, in which case the imported appearance is gated as
   * below; and `skeleton` is `null`, because a riggable actor goes through
   * `forgeCast` and a prop's moving parts are articulation nodes, not bones.
   * `validateModel` covers parts, materials, extents, body and
   * affordances, with paths remapped onto `$input.model`.
   *
   * An imported appearance needs a `modelRef`, origin `"imported"`, a non-null
   * `asset`, and a sealed closure: unique non-blank asset paths with `sha256:`
   * digests of 64 lowercase hex digits, the rigid `gltf-static-v1` profile on
   * the closure and every LOD with no humanoid bones, unique LOD levels whose
   * asset and digest match the sealed ledger, and a `hero` LOD binding the
   * model's own asset. Whether the reference resolves and the digests match
   * bytes on disk is the builder's check, since the engine holds neither the
   * registry nor the files.
   *
   * The articulation contract (when present): at least one joint; joint node
   * ids unique; parents resolving within the declared nodes (`null` is the
   * prop's root) without a cycle; each joint's optional `mesh` naming a part of
   * this prop's own model, and no part claimed by two joints; the binding
   * targeting the declared profile; every `boneMap` value naming a declared
   * node; and every semantic key the profile references
   * ({@link profileSemanticKeys}) mapped. `bindProfile` would throw on the first
   * missing key, so reporting all of them lets one correction round see the
   * whole list, and a spec that passes binds without a throw.
   */
  export function forgeProp(spec: IAutoMoviePropSpec): IAutoMovieForgedProp {
    const out: IAutoMovieViolationCollector = new AutoMovieEngineViolationCollector();

    if (spec.model.id !== spec.node)
      out.push(
        "type",
        "$input.model.id",
        `model id must equal the prop node "${spec.node}" (the staged scene joins on it), but was "${spec.model.id}"`,
        spec.model.id,
      );
    const modelRef: string | null = spec.modelRef ?? null;
    if (modelRef === null) {
      if (spec.model.origin !== "generated")
        out.push(
          "type",
          "$input.model.origin",
          `a forged prop's origin must be "generated", but was "${spec.model.origin}"`,
          spec.model.origin,
        );
    } else gateImportedAppearance(spec.model, modelRef, out);
    if (spec.model.skeleton !== null)
      out.push(
        "type",
        "$input.model.skeleton",
        "a prop must be skeleton-less, riggable actors go through forgeCast; moving parts are articulation nodes",
        spec.model.skeleton.id,
      );

    const validated: IAutoMovieConstraintValidation = AutoMovieEngineModelValidation.validateModel(
      {
        model: spec.model,
      },
    );
    appendNested(out, validated, (path: string): string =>
      path.replace("$input", "$input.model"),
    );

    if (spec.articulation !== null)
      gateArticulation(spec.articulation, spec.model, out);

    return toValidation(out.items, (): IAutoMoviePropSpec => spec);
  }

  /**
   * The world frame a placement relation anchors to, or `null` when it has
   * none.
   *
   * This is the relative-transform half of placement: a source that wants
   * twelve chairs around a table asks for the table's `stack-top` frame once
   * and offsets from it in a loop, instead of typing twelve world positions
   * that stop being right the moment the table moves. Each target kind answers
   * as follows:
   *
   * - `prop-affordance`: the affordance's frame under the staged piece's
   *   transform; `null` when the prop, its staged piece or the affordance is
   *   missing.
   * - `element`: the element's rest-pose world transform.
   * - `boundary`: the rest-pose world transform of its first realizing element.
   * - `opening`: the rest-pose world transform of its filling element; `null` for
   *   an open cut.
   * - `surface`: a point inside the widest convex piece of the patch, at the
   *   patch's height there, with identity rotation and unit scale; `null` for a
   *   patch with no area.
   * - `space`: always `null`, because a region has no frame.
   *
   * A building target also answers `null` when its environment, element or
   * record is missing or an element's parent chain is missing or cyclic. Rest
   * pose means operating states are ignored: an anchor on a door is where the
   * door hangs, not where it swings to. Lookups take the first record of a
   * given id; two records sharing one id is a contradiction
   * {@link validatePropPlacements} refuses by name, so resolving it a second
   * time here would report the same defect in a worse place.
   *
   * The composed affine matrix is returned as a decomposed TRS with normalized
   * rotation. Rotations combined with nonuniform parent scales can introduce
   * shear that this representation does not preserve; the result is not a
   * general affine anchor matrix. Matrix4.decompose can throw when derived
   * affine arithmetic cannot produce a finite frame; null covers the stated
   * missing/cyclic/absent-face cases, not every numerical failure.
   *
   * @param props.target The relation target to anchor to.
   * @param props.environments The buildings a building target may name.
   * @param props.props The prop registry a prop-affordance target may name.
   * @param props.set The staged set pieces that place those props.
   * @returns The anchor's world transform with a unit rotation, or `null`.
   */
  export function propAnchorFrame(
    props: IAutoMoviePropAnchorFrame.IProps,
  ): IAutoMovieTransform | null {
    const target: IAutoMoviePropRelationTarget = props.target;
    if (target.kind === "prop-affordance") {
      const spec: IAutoMoviePropSpec | undefined = (props.props ?? []).find(
        (prop: IAutoMoviePropSpec): boolean => prop.node === target.prop,
      );
      const piece: IAutoMovieStageSetPiece | undefined = (props.set ?? []).find(
        (item: IAutoMovieStageSetPiece): boolean => item.node === target.prop,
      );
      const affordance: IAutoMovieAffordance | undefined =
        spec?.model.affordances?.find(
          (candidate: IAutoMovieAffordance): boolean =>
            candidate.id === target.affordance,
        );
      if (spec === undefined || piece === undefined || affordance === undefined)
        return null;
      return transformOf(
        AutoMovieEngineMatrix4.multiply(
          AutoMovieEngineStaging.setPieceMatrix(piece),
          AutoMovieEngineMatrix4.compose(
            affordance.frame.translation,
            affordance.frame.rotation,
            affordance.frame.scale,
          ),
        ),
      );
    }
    const environment: IAutoMovieBuiltEnvironment | undefined =
      props.environments.find(
        (candidate: IAutoMovieBuiltEnvironment): boolean =>
          candidate.id === target.environment,
      );
    if (environment === undefined) return null;
    switch (target.kind) {
      case "space":
        return null;
      case "element":
        return elementFrame(environment, target.element);
      case "boundary": {
        const boundary: IAutoMovieBuiltBoundary | undefined =
          environment.boundaries.find(
            (candidate: IAutoMovieBuiltBoundary): boolean =>
              candidate.id === target.boundary,
          );
        const element: string | undefined = boundary?.elements[0];
        return element === undefined
          ? null
          : elementFrame(environment, element);
      }
      case "opening": {
        const opening: IAutoMovieBuiltOpening | undefined =
          environment.openings.find(
            (candidate: IAutoMovieBuiltOpening): boolean =>
              candidate.id === target.opening,
          );
        const fill: string | null = opening?.fill ?? null;
        return fill === null ? null : elementFrame(environment, fill);
      }
      case "surface": {
        const entry: IAutoMovieBuiltSurface | undefined =
          environment.surfaces.find(
            (candidate: IAutoMovieBuiltSurface): boolean =>
              candidate.surface.id === target.surface,
          );
        if (entry === undefined) return null;
        // The anchor has to be on the patch, and a vertex mean is not: the mean
        // of an L-shaped plate's corners falls in its notch, and the mean of a
        // holed slab's falls down the atrium.
        const anchor: IPlanPoint | null =
          AutoMovieEngineSpace.footprintInteriorPoint(
            AutoMovieEngineSpace.surfaceFootprint(entry.surface),
          );
        if (anchor === null) return null;
        return AutoMovieEngineTransform.of(
          {
            x: anchor.x,
            y: prepareSurfaceGround(entry.surface)(anchor.x, anchor.z),
            z: anchor.z,
          },
          { x: 0, y: 0, z: 0, w: 1 },
        );
      }
    }
  }

  /**
   * Every opening and connector a world volume intrudes on, openings first,
   * each group in declaration order.
   *
   * An opening is measured through the element that fills it, at its rest pose:
   * the fill's model parts, placed under its rest world matrix, bound the hole.
   * An open cut (`fill: null`), a fill that draws no model or whose model lives
   * outside the record, and a fill whose parent chain is missing or cyclic are
   * reported by neither this query nor the validator, because a passage nothing
   * measures cannot be proven blocked and guessing where the hole is would be
   * worse than saying nothing. A model present in the record but without
   * measurable vertices instead receives
   * AutoMovieEngineBuiltEnvironment.placedPartBoxes' degenerate box at the
   * staged fill element's world origin; this query preserves that fallback.
   *
   * A connector is swept from its own route: each segment's box widens by half
   * the usable width horizontally and rises by the clear height, which is the
   * volume a body traversing it needs. A varying section is read at the
   * segment's ends and at every section station inside it, and the segment
   * takes the widest width and tallest clearance among them, so the box stays
   * an outer bound of the tapering corridor. A connector that states no
   * section, or whose route has no length, sweeps nothing: an unstated width is
   * not a width of zero, and `validateBuiltEnvironment` refuses that record on
   * its own path.
   *
   * Intrusion is {@link propBoundsOverlap}, so a volume that only touches a
   * passage does not block it.
   *
   * @param props.environment The building whose passages are checked.
   * @param props.bounds The intruding world volume, in metres.
   * @returns One blockage per intruded passage.
   */
  export function propBlockedPassages(
    props: IAutoMoviePropBlockedPassages.IProps,
  ): IAutoMoviePassageBlockage[] {
    return createPropPassageBlocker(props.environment)(props.bounds);
  }

  /** Test whether two world-space prop boxes overlap strictly along every axis. */
  export function propBoundsOverlap(
    left: IAutoMoviePropBox,
    right: IAutoMoviePropBox,
  ): boolean {
    return (
      left.min.x < right.max.x &&
      left.max.x > right.min.x &&
      left.min.y < right.max.y &&
      left.max.y > right.min.y &&
      left.min.z < right.max.z &&
      left.max.z > right.min.z
    );
  }

  /**
   * The world-axis-aligned keep-out volumes one staged prop declares, one per
   * `placement.clearance` entry in declaration order, each keeping its id.
   *
   * Each model-local box goes through the piece's full staged transform, so a
   * rotated prop's keep-out widens rather than being re-fitted. Every declared
   * box is transformed, including one whose bounds the validator rejects:
   * filtering here would hide a malformed volume from a source-side search
   * instead of letting `validatePropPlacements` name it. A prop with no
   * placement or no clearance answers an empty list.
   *
   * @param props.prop The prop's registry entry.
   * @param props.piece The set piece that stages it.
   * @returns New world boxes in metres, one per declared clearance.
   */
  export function propClearanceBounds(
    props: IAutoMoviePropClearanceBounds.IProps,
  ): IAutoMoviePropClearanceBounds[] {
    const matrix: number[] = AutoMovieEngineStaging.setPieceMatrix(props.piece);
    return (props.prop.placement?.clearance ?? []).map(
      (clearance: IAutoMovieClearanceBox): IAutoMoviePropClearanceBounds => ({
        id: clearance.id,
        ...AutoMovieEngineMath.prepareTransformedBoxBounds(clearance)(matrix),
      }),
    );
  }

  /**
   * The world-axis-aligned volume one staged prop occupies.
   *
   * A declared `placement.footprint` wins because it is the prop's own
   * statement of what it takes up; otherwise the bound is derived from the
   * prop's own model parts, each placed under its part transform and read
   * through `tessellate` for a primitive. Either way the volume travels through
   * the piece's full staged transform before the world bound is taken, so a
   * rotated prop widens rather than being re-fitted to its local box.
   *
   * Those parts are the prop's geometry, not necessarily what a viewer draws. A
   * prop citing an external appearance keeps its registered deterministic
   * proxy; this engine query does not open imported asset bytes. An explicit
   * footprint states the use volume when the proxy is too crude. If no part
   * carries a vertex, AutoMovieEngineBuiltEnvironment.placedPartBoxes returns a
   * zero box at the staged piece's world origin.
   *
   * @param props.prop The prop's registry entry.
   * @param props.piece The set piece that stages it.
   * @returns A new world box in metres.
   */
  export function propOccupancyBounds(
    props: IAutoMoviePropOccupancyBounds.IProps,
  ): IAutoMoviePropBox {
    const matrix: number[] = AutoMovieEngineStaging.setPieceMatrix(props.piece);
    const footprint: IAutoMoviePropBox | null =
      props.prop.placement?.footprint ?? null;
    if (footprint !== null) return AutoMovieEngineMath.prepareTransformedBoxBounds(footprint)(matrix);
    return AutoMovieEngineFraming.unionSubjectBoxes(
      AutoMovieEngineBuiltEnvironment.placedPartBoxes(props.prop.model, matrix),
    )!;
  }

  /**
   * Whether a world volume lies inside a logical space or the spaces below it.
   *
   * Each of the box's eight corners must lie in some space of the subtree, read
   * through `builtSpaceContainsPoint`, the same per-space rule
   * `AutoMovieEngineBuiltEnvironment.prepareEnvironmentContainsPoint` folds.
   * The corners may lie in different child spaces, and because only corners are
   * tested, a box whose corners are inside a non-convex space while its middle
   * crosses a notch is accepted.
   *
   * A subtree that states no volume at all locates nothing, so it excludes
   * nothing and the answer is `true`: a purely semantic container such as "the
   * west wing" is a name, not a boundary, and refusing props inside it would
   * invent a geometric claim the author never made. An undeclared space throws
   * the `Error` of `requireBuiltSpace`. The prop placement gate and the service
   * network gate judge `in-space` containment with it.
   *
   * @param props.environment The building that declares the space.
   * @param props.space Id of the logical space.
   * @param props.bounds World volume to test, in metres.
   * @returns True when every corner is inside, or the subtree states no volume.
   */
  export function propSpaceContainsBounds(
    props: IAutoMoviePropSpaceContainsBounds.IProps,
  ): boolean {
    AutoMovieEngineBuiltEnvironmentWorkflow.requireSpace(
      props.environment,
      props.space,
    );
    const included: string[] = AutoMovieEngineBuiltEnvironment.spaceSubtree(
      props.environment.spaces,
      props.space,
    );
    const subtree: IAutoMovieBuiltSpace[] = props.environment.spaces.filter(
      (space: IAutoMovieBuiltSpace): boolean => included.includes(space.id),
    );
    if (!subtree.some(AutoMovieEngineBuiltEnvironment.spaceStatesVolume)) return true;
    const contains = subtree.map((space) => {
      let read: ((point: IAutoMovieVector3) => boolean) | undefined;
      return (point: IAutoMovieVector3): boolean =>
        (read ??= AutoMovieEngineBuiltEnvironment.prepareSpaceContainsPoint(space))(point);
    });
    const min: IAutoMovieVector3 = props.bounds.min;
    const max: IAutoMovieVector3 = props.bounds.max;
    for (const x of [min.x, max.x])
      for (const y of [min.y, max.y])
        for (const z of [min.z, max.z])
          if (!contains.some((read) => read({ x, y, z }))) return false;
    return true;
  }

  /**
   * The face one `on-support` relation resolves to, or `null` when the record
   * states none.
   *
   * A `surface` target resolves to the cited built environment's support patch:
   * its own footprint, holes included, and its own height rule. A
   * `prop-affordance` target resolves to the host prop's `stack-top` extent
   * carried through the affordance frame and the host's full staged transform
   * ({@link setPieceMatrix}), hulled into one convex ring, with a plane height
   * rule through the transformed top.
   *
   * Nothing is guessed. A citation that does not resolve, a host that is not
   * staged, a contact of a kind that carries no face (`handle`, `socket`,
   * `hook`), a `stack-top` without an extent, a patch whose region encloses no
   * area, and a top staged edge-on to the ground each answer `null`, because a
   * face nobody can measure is not a face a prop can be proven off. The edge-on
   * top's height over the ground plan is not a function, so there is no rule to
   * read it by, and inventing one would refuse or excuse a prop for a number
   * the author never wrote.
   *
   * Lookups take the first record of a given id, exactly as
   * {@link propAnchorFrame} does and for the same reason: contradicting ids are
   * {@link validatePropPlacements}'s own refusal, by name.
   *
   * @param props The relation target and the records it may cite.
   * @returns The face in world metres, or null for the stated
   *   unresolved/degenerate cases. Finite authored transforms alone do not
   *   ensure finite derived plane coefficients.
   */
  export function propSupportFace(
    props: IAutoMoviePropSupportFace.IProps,
  ): IAutoMoviePropSupportFace | null {
    const target:
      | IAutoMoviePropRelationTargetSurface
      | IAutoMoviePropRelationTargetPropAffordance = props.target;
    if (target.kind === "surface") {
      const environment: IAutoMovieBuiltEnvironment | undefined =
        props.environments.find(
          (candidate: IAutoMovieBuiltEnvironment): boolean =>
            candidate.id === target.environment,
        );
      const entry: IAutoMovieBuiltEnvironment["surfaces"][number] | undefined =
        environment?.surfaces.find(
          (candidate: IAutoMovieBuiltEnvironment["surfaces"][number]): boolean =>
            candidate.surface.id === target.surface,
        );
      if (entry === undefined) return null;
      const polygon: IAutoMovieFootprint = AutoMovieEngineSpace.surfaceFootprint(
        entry.surface,
      );
      if (AutoMovieEngineSpace.footprintConvexPieces(polygon).length === 0) return null;
      return { polygon, height: entry.surface };
    }
    const spec: IAutoMoviePropSpec | undefined = (props.props ?? []).find(
      (prop: IAutoMoviePropSpec): boolean => prop.node === target.prop,
    );
    const piece: IAutoMovieStageSetPiece | undefined = (props.set ?? []).find(
      (item: IAutoMovieStageSetPiece): boolean => item.node === target.prop,
    );
    const affordance: IAutoMovieAffordance | undefined =
      spec?.model.affordances?.find(
        (candidate: IAutoMovieAffordance): boolean =>
          candidate.id === target.affordance,
      );
    if (spec === undefined || piece === undefined || affordance === undefined)
      return null;
    if (affordance.kind !== "stack-top" || affordance.extent === null)
      return null;
    const matrix: number[] = AutoMovieEngineMatrix4.multiply(
      AutoMovieEngineStaging.setPieceMatrix(piece),
      AutoMovieEngineMatrix4.compose(
        affordance.frame.translation,
        affordance.frame.rotation,
        affordance.frame.scale,
      ),
    );
    const height: IAutoMovieHeightSurface | null = facePlane(matrix);
    if (height === null) return null;
    return {
      polygon: {
        outer: AutoMovieEngineSpace.footprintRing(
          AutoMovieEngineMath.prepareConvexHull2D()(
            affordance.extent.map(
              (corner: IAutoMovieVector3): IAutoMovieVector3 =>
                AutoMovieEngineMatrix4.transformPoint(matrix, {
                  x: corner.x,
                  y: 0,
                  z: corner.z,
                }),
            ),
          ),
        ),
        holes: [],
      },
      height,
    };
  }

  /**
   * How far a staged prop's underside stands above the face it rests on, in
   * metres: negative where it sinks into the support, zero where it touches it,
   * positive where it floats. `null` when no probe of the prop's footprint lies
   * over the face at all, which is the answer for a prop that does not stand
   * over its support rather than one standing at the wrong height on it.
   *
   * Contact is probed from both sides: at the footprint's four corners and its
   * centre where those land on the face, and at the face's own ring corners,
   * holes included, where those land under the footprint. One side alone would
   * be wrong in one direction each. A prop standing on a patch smaller than
   * itself covers none of its own probes with the patch, and a patch wider than
   * the prop is never reached at its corners, so a bench on a plinth and a
   * chair on a floor are the same question asked from whichever side can answer
   * it.
   *
   * The deepest probe answers, which is what lets a box resting along one edge
   * of a ramp still be resting on it while a box whose near corner has gone
   * through the ramp is not, and it is the same footprint sampling
   * {@link prepareSupportContacts} decides a scene's supports by. Relief between the
   * probes is not read: a support that rises and falls between them is answered
   * where they stand. Edge intersections are not added as probes, so a thin
   * overlap can be missed and even a planar support need not expose its deepest
   * overlapping point to this finite probe set.
   *
   * @param props The face and the prop's world box.
   * @returns The smallest underside rise over the probed points, or `null`.
   */
  export function propSupportGap(
    props: IAutoMoviePropSupportGap.IProps,
  ): number | null {
    return preparePropSupportGap(props.face)(props.bounds);
  }

  /** Prepare the face's height and footprint for prop occupancy reads. */
  export function preparePropSupportGap(
    face: IAutoMoviePropSupportFace,
  ): (bounds: IAutoMoviePropBox) => number | null {
    const ground: (x: number, z: number) => number = prepareSurfaceGround(
      face.height,
    );
    const probes = preparePropSupportProbes(face);
    return (bounds): number | null => {
      let gap: number | null = null;
      for (const probe of probes(bounds)) {
        const rise: number = bounds.min.y - ground(probe.x, probe.z);
        gap = gap === null ? rise : Math.min(gap, rise);
      }
      return gap;
    };
  }

  /**
   * Validate a source-owned prop registry, its unique staged join, its typed
   * building relations, its support graph, the bearing of every prop on the
   * face it says holds it up, and every transformed volume it claims.
   *
   * Registry construction is deliberately a separate first pass. A lamp may
   * cite a table declared later without changing the result, while duplicate
   * prop, set-piece, or building-environment identities stay explicit rather
   * than being hidden by `Map`'s last-write-wins behavior. Each prop is forged
   * with `forgeProp`, whose violations are re-rooted at the prop's path, and
   * must be staged by exactly one set piece drawing its model.
   *
   * A relation must cite a target kind its relation kind accepts, a target that
   * resolves, and, for a prop affordance, a different, uniquely declared prop
   * whose affordance has the kind the relation needs: `stack-top` to rest on,
   * `socket` to attach, `hook` to hang. A prop occupies at most one space and
   * fills at most one opening, every building relation stays in the occupied
   * space's environment, a supporting prop stays there too, and contact
   * relations may not form a cycle. Footprints and clearances need finite,
   * positive extents and clearance ids are unique per prop.
   *
   * A prop omitting placement makes no relation, containment, overlap or
   * passage claim of its own, but its staged occupancy can obstruct another
   * prop's clearance and its model affordances can support another prop.
   * Geometry delegates to validatePropPlacementGeometry: a space subtree with
   * neither cells nor shells imposes no containment restriction, shell-only
   * spaces are measured, and model-less fills or ambiguous staging joins cannot
   * supply the corresponding bounds.
   *
   * Where a prop's appearance came from changes nothing here. A prop drawing an
   * external asset (`IAutoMoviePropSpec.modelRef`) forges like any other, so it
   * is contained, borne, cleared, and judged against passages through exactly
   * these rules, read off the deterministic proxy `propOccupancyBounds`
   * measures and the affordances its own spec declares.
   */
  export function validatePropPlacements(
    props: IAutoMovieValidatePropPlacements.IProps,
  ): IAutoMovieConstraintValidation {
    const out: IAutoMovieViolationCollector =
      new AutoMovieEngineViolationCollector();
    const byNode: Props = indexBy(
      props.props,
      (prop: IAutoMoviePropSpec): string => prop.node,
    );
    const setByNode: ReadonlyMap<
      string,
      readonly IRegistryRecord<IAutoMovieStageSetPiece>[]
    > = indexBy(
      props.set,
      (piece: IAutoMovieStageSetPiece): string => piece.node,
    );
    const environments: Environments = indexBy(
      props.builtEnvironments,
      (environment: IAutoMovieBuiltEnvironment): string => environment.id,
    );
    const unique: Map<string, IAutoMovieBuiltEnvironment> = new Map();
    for (const [id, matches] of environments)
      if (matches.length === 1) unique.set(id, matches[0]!.value);

    reportDuplicates(byNode, "$input.props", "node", "prop node", out);
    reportDuplicates(setByNode, "$input.set", "node", "staged set node", out);
    reportDuplicates(
      environments,
      "$input.builtEnvironments",
      "id",
      "built environment id",
      out,
    );

    const entries: GeometryEntry[] = props.props.map(
      (prop: IAutoMoviePropSpec, index: number): GeometryEntry => {
        const path: string = `$input.props[${index}]`;
        const forged: IAutoMovieForgedProp = forgeProp(prop);
        appendNested(out, forged, (source: string): string =>
          source.replace("$input", path),
        );
        const pieces: readonly IRegistryRecord<IAutoMovieStageSetPiece>[] =
          setByNode.get(prop.node) ?? [];
        if (pieces.length === 0)
          out.push(
            "type",
            `${path}.node`,
            `prop "${prop.node}" needs one staged set placement`,
            prop.node,
          );
        else if (pieces.length === 1 && pieces[0]!.value.model !== prop.model.id)
          out.push(
            "type",
            `$input.set[${pieces[0]!.index}].model`,
            `staged prop "${prop.node}" uses model "${pieces[0]!.value.model}" instead of "${prop.model.id}"`,
            pieces[0]!.value.model,
          );
        return {
          prop,
          index,
          piece: pieces.length === 1 ? pieces[0]!.value : undefined,
          forged: forged.success,
          // The prop indexed itself, so its own bucket always exists.
          unique: byNode.get(prop.node)!.length === 1,
          located: locatedEnvironment(prop, unique),
        };
      },
    );

    props.props.forEach((prop: IAutoMoviePropSpec, index: number): void => {
      if (prop.placement !== undefined)
        validatePlacement(
          { value: prop, index },
          environments,
          unique,
          byNode,
          out,
        );
    });
    validatePropSupportCycles(props.props, out);
    validatePropPlacementGeometry({ entries, environments: unique, out });
    return out.toValidation();
  }
}
