import { nclose, throwsError, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import {
  type IAutoMovieBuiltElement,
  type IAutoMovieBuiltEnvironment,
  IAutoMovieClip,
  IAutoMovieConstraintViolation,
  type IAutoMovieForgedProp,
  IAutoMovieModelPart,
  IAutoMovieNode,
  type IAutoMoviePassageBlockage,
  IAutoMoviePropArticulation,
  type IAutoMoviePropBox,
  type IAutoMoviePropClearanceBounds,
  type IAutoMoviePropRelation,
  type IAutoMoviePropRelationTarget,
  IAutoMoviePropSpec,
  type IAutoMoviePropSupportFace,
  type IAutoMovieResolveOutput,
  type IAutoMovieResolveViolation,
  type IAutoMovieSkeleton,
  type IAutoMovieStageSetPiece,
  type IAutoMovieTransform,
  type IAutoMovieConstraintValidation,
} from "@automovie/interface";

import {
  AutoMovieEngineArchitecture,
  AutoMovieEngineProp,
  AutoMovieEngineResolve,
  AutoMovieEngineSpace,
} from "../index";
import { createSkeleton } from "../internal/test/archetypes/createSkeleton";
import { hasViolation } from "../internal/test/archetypes/hasViolation";
import { namedFacts } from "../internal/test/archetypes/namedFacts";
import {
  assertFilmImportedLodClosure,
} from "../internal/test/engine/assertFilmImportedLodClosure";
import {
  assertFilmPropPassagesAndAnchors,
} from "../internal/test/engine/assertFilmPropPassagesAndAnchors";
import {
  assertFilmPropSupportFaces,
} from "../internal/test/engine/assertFilmPropSupportFaces";
import { createDoorPropSpec } from "../internal/test/engine/createDoorPropSpec";
import {
  createFilmPropPlacementGeometryCases,
} from "../internal/test/engine/createFilmPropPlacementGeometryCases";
import {
  createFilmPropPlacementIdentityCases,
} from "../internal/test/engine/createFilmPropPlacementIdentityCases";
import {
  createFilmPropPlacementScenario,
} from "../internal/test/engine/createFilmPropPlacementScenario";
import {
  createImportedPropSpec,
} from "../internal/test/engine/createImportedPropSpec";
import { createModel } from "../internal/test/engine/createModel";
import {
  FILM_IMPORTED_PROP_BYTES,
} from "../internal/test/engine/FILM_IMPORTED_PROP_BYTES";
import {
  filmImportedPropDigest as digest,
} from "../internal/test/engine/filmImportedPropDigest";
import type { IFilmChairRing } from "../internal/test/engine/IFilmChairRing";
import type {
  IFilmChairRingInput,
} from "../internal/test/engine/IFilmChairRingInput";
import type {
  IFilmPropPatchInput,
} from "../internal/test/engine/IFilmPropPatchInput";
import { propEnvironment } from "../internal/test/engine/propEnvironment";
import { charger } from "../internal/test/engine/propPlacementFixtures/charger";
import { inSpace } from "../internal/test/engine/propPlacementFixtures/inSpace";
import { lamp } from "../internal/test/engine/propPlacementFixtures/lamp";
import {
  propRegistry,
} from "../internal/test/engine/propPlacementFixtures/propRegistry";
import { propSet } from "../internal/test/engine/propPlacementFixtures/propSet";
import { sconce } from "../internal/test/engine/propPlacementFixtures/sconce";
import {
  sculpture,
} from "../internal/test/engine/propPlacementFixtures/sculpture";
import { table } from "../internal/test/engine/propPlacementFixtures/table";

/**
 * Apply an authored mutation to a fresh door's articulation node list.
 *
 * The owning test chooses node indexes and panel/sash identities independently
 * of forge output. The copied list retains the fixture's original order.
 */
function withNodes(
  mutate: (nodes: IAutoMovieNode[]) => IAutoMovieNode[],
): IAutoMoviePropSpec {
  const spec: IAutoMoviePropSpec = createDoorPropSpec();
  return {
    ...spec,
    articulation: {
      ...spec.articulation!,
      nodes: mutate([...spec.articulation!.nodes]),
    },
  };
}

/**
 * Give one authored joint index the requested mesh reference.
 *
 * Index one is the fixture hinge; panel is declared and sash is absent. The
 * owning test asserts admission and lowering of the resulting authored inputs.
 */
function drives(index: number, part: string): IAutoMoviePropSpec {
  return withNodes((nodes: IAutoMovieNode[]): IAutoMovieNode[] =>
    nodes.map((node: IAutoMovieNode, i: number): IAutoMovieNode =>
      i === index ? { ...node, mesh: part } : node,
    ),
  );
}

/**
 * Quaternion components for a declared degree turn about +Y.
 *
 * The standard half-angle sine/cosine formula constructs authored clip input
 * independently of resolveFrame; the owning test derives expected world bases.
 */
function yQuat(deg: number): number[] {
  const half: number = (deg * Math.PI) / 360;
  return [0, Math.sin(half), 0, Math.cos(half)];
}

/**
 * Build the original one-key hinge rotation clip without sampling it.
 *
 * The owner contrasts 90-degree and 150-degree authored turns. Interpolation
 * between keys and looping are outside this one-key fixture.
 */
function swing(deg: number): IAutoMovieClip {
  return {
    id: "swing",
    name: null,
    duration: 1,
    loop: "none",
    tracks: [
      {
        channel: { kind: "node", node: "hinge", path: "rotation" },
        times: [0],
        values: yQuat(deg),
        interpolation: "linear",
      },
    ],
  };
}

/**
 * Read the column-major world matrix's local X basis.
 *
 * Indexes zero through two are observed output; the owning test derives the
 * expected components separately from Y-axis rotation trigonometry.
 */
function basisX(m: number[]): [number, number, number] {
  return [m[0]!, m[1]!, m[2]!];
}

/**
 * Forge a fresh door after the caller applies its authored mutation.
 *
 * The owning test supplies authored bad identities, graph edges, mappings and
 * extents and asserts located refusals; this adapter derives no expected
 * findings.
 */
function broken(
  mutate: (spec: IAutoMoviePropSpec) => IAutoMoviePropSpec,
): ReturnType<typeof AutoMovieEngineProp.forgeProp> {
  return AutoMovieEngineProp.forgeProp(mutate(createDoorPropSpec()));
}

const HERO_BYTES: string = FILM_IMPORTED_PROP_BYTES.hero;

const SIDECAR_BYTES: string = FILM_IMPORTED_PROP_BYTES.sidecar;

/**
 * Forge a fresh imported chair after one mutation, so cases never compound.
 *
 * The owning entry supplies the required refusal path and reason fragment;
 * accepted neighbors use tolerated. No asset bytes are loaded.
 */
function refuses(
  mutate: (spec: IAutoMoviePropSpec) => void,
  path: string,
  message: string,
): boolean {
  const spec: IAutoMoviePropSpec = createImportedPropSpec();
  mutate(spec);
  const result: IAutoMovieForgedProp = AutoMovieEngineProp.forgeProp(spec);
  return (
    result.success === false &&
    result.errors.some(
      (item: IAutoMovieConstraintViolation): boolean =>
        item.path === path && item.expected.includes(message),
    )
  );
}

/**
 * The same mutation, asserted to leave the prop forgeable.
 *
 * Calls the real prop forge on fresh input and returns admission to the owning
 * entry's predicate.
 */
function tolerated(mutate: (spec: IAutoMoviePropSpec) => void): boolean {
  const spec: IAutoMoviePropSpec = createImportedPropSpec();
  mutate(spec);
  return AutoMovieEngineProp.forgeProp(spec).success;
}

/**
 * Construct a literal axis-aligned box for independently authored geometric
 * expectations.
 */
function box(
  minX: number,
  minY: number,
  minZ: number,
  maxX: number,
  maxY: number,
  maxZ: number,
): IAutoMoviePropBox {
  return {
    min: { x: minX, y: minY, z: minZ },
    max: { x: maxX, y: maxY, z: maxZ },
  };
}

/** Compare both bound vectors through the shared numerical predicate. */
function boxClose(
  actual: IAutoMoviePropBox,
  expected: IAutoMoviePropBox,
): boolean {
  return vclose(actual.min, expected.min) && vclose(actual.max, expected.max);
}

const UNIT: IAutoMovieStageSetPiece = {
  node: "probe",
  model: "probe",
  position: { x: 0, y: 0, z: 0 },
};

/** A square support face whose height changes by `slopeZ` metres per metre of Z. */
function patch(props: IFilmPropPatchInput): IAutoMoviePropSupportFace {
  const centre: number = props.atX ?? 0;
  return {
    polygon: {
      outer: AutoMovieEngineSpace.footprintRing([
        { x: centre - props.half, y: 0, z: -props.half },
        { x: centre + props.half, y: 0, z: -props.half },
        { x: centre + props.half, y: 0, z: props.half },
        { x: centre - props.half, y: 0, z: props.half },
      ]),
      holes: [],
    },
    height: {
      height: {
        kind: "plane",
        originHeight: props.originHeight,
        slopeX: 0,
        slopeZ: props.slopeZ ?? 0,
      },
    },
  };
}

/** The table's own top face, read off the registry the room is staged with. */
function tableTop(
  piece: IAutoMovieStageSetPiece = propSet()[0]!,
): IAutoMoviePropSupportFace | null {
  return AutoMovieEngineProp.propSupportFace({
    target: { kind: "prop-affordance", prop: "table", affordance: "top" },
    environments: [],
    props: propRegistry(),
    set: [piece],
  });
}

/** A measured bearing that landed on the face and reads as `expected`. */
function bearing(gap: number | null, expected: number): boolean {
  return gap !== null && nclose(gap, expected);
}

/** A quaternion turning `deg` about `+X`, the axis that tips a top over. */
function tipped(deg: number): IAutoMovieStageSetPiece["rotation"] {
  return {
    x: Math.sin((deg * Math.PI) / 360),
    y: 0,
    z: 0,
    w: Math.cos((deg * Math.PI) / 360),
  };
}

/**
 * A ring of chairs authored the way a production would: one loop, one anchor, a
 * declared seed, and no hand-typed world coordinate.
 *
 * The angular offset is drawn from a small integer hash of the seed and the
 * slot index rather than from a global generator, so the layout depends on the
 * inputs alone: the same seed and the same count reproduce byte for byte
 * regardless of the order the slots are evaluated in.
 */
function chairRing(props: IFilmChairRingInput): IFilmChairRing {
  const environment: IAutoMovieBuiltEnvironment = propEnvironment();
  const anchor: IAutoMovieTransform = AutoMovieEngineProp.propAnchorFrame({
    target: { kind: "surface", environment: "house", surface: "floor" },
    environments: [environment],
  })!;
  const specs: IAutoMoviePropSpec[] = [];
  const set: IAutoMovieStageSetPiece[] = [];
  for (let slot: number = 0; slot < props.count; ++slot) {
    const node: string = `chair-${slot}`;
    const jitter: number =
      ((props.seed * 2654435761 + slot * 40503) % 360) / 3600;
    const angle: number = ((slot / props.count) * 2 + jitter) * Math.PI;
    specs.push({
      node,
      model: { ...createModel(null), id: node },
      articulation: null,
      placement: {
        relations: [
          inSpace("room"),
          {
            kind: "on-support",
            target: { kind: "surface", environment: "house", surface: "floor" },
          },
        ],
        footprint: null,
        clearance: [],
      },
    });
    set.push({
      node,
      model: node,
      position: {
        x: anchor.translation.x + Math.cos(angle) * 3,
        y: anchor.translation.y + 0.3,
        z: anchor.translation.z + Math.sin(angle) * 3,
      },
    });
  }
  return { specs, set };
}

describe("AutoMovieEngineProp.forgeProp", (): void => {
  /**
   * ForgeProp accepts a prop authored entirely as data (crude primitive parts
   * carrying a physical body, a stack-top affordance, and a self-declared hinge
   * articulation) when both the model contract and the articulation contract
   * hold.
   *
   * Scenarios:
   *
   * 1. The fully-loaded door prop passes and the accepted spec is echoed for the
   *    staging join.
   * 2. A rigid prop (articulation null) passes on the model contract alone: the
   *    articulation gates never fire for it.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios identify the articulated door and the rigid control, and state what accepted output carries into staging.
   * @evidence contracts/development/testing.md#behavioral-verification The test forges the full authored door and a version with articulation removed, then compares success and the returned spec used by staging.
   * @evidence contracts/development/testing.md#independent-expectations The fixture includes the required generated model, physical body and affordance. Its articulation binds its own declared nodes. Removing the articulation leaves the same valid model, so any articulation-specific gate cannot apply to the rigid case.
   */
  test("ForgeProp accepts a prop authored entirely as data (crude primitive parts carrying a physical body, a stack-top affordance, and a self-declared hinge articulation) when both the model contract and the articulation contract hold", (): void => {
    const spec: IAutoMoviePropSpec = createDoorPropSpec();
    const forged: IAutoMovieForgedProp = AutoMovieEngineProp.forgeProp(spec);
    assert.equal(forged.success, true, "articulated prop passes");
    assert.equal(forged.success === true ? forged.value?.node : null, "door", "accepted spec echoed");

    const rigid: IAutoMovieForgedProp = AutoMovieEngineProp.forgeProp({
      ...spec,
      articulation: null,
    });
    assert.equal(rigid.success, true, "rigid prop passes");
  });

  /**
   * A prop joint may name the part it drives, and `forgeProp` holds that name to
   * the prop's own model.
   *
   * The reference is what makes a declared joint visible: a hinge that names no
   * part turns an empty frame while the leaf stands still, so a shot renders a
   * door that validated clean and never opened. The gate therefore has to catch
   * the two ways the name can be wrong before the frame does, and it has to leave
   * the lowered id alone, because the id is what a shot's `objectMotions` channel
   * and the viewer's lookup both spell.
   *
   * Scenarios:
   *
   * 1. The hinge driving the model's own `panel` part forges, and the lowered scene
   *    id of that joint is the placement child `sceneToNodes` writes.
   * 2. A joint naming a part the model does not declare is a `type` violation at
   *    that joint's own `mesh` path, and no other joint is blamed.
   * 3. Two joints claiming one part violate at the second claim, naming the first; a
   *    part rides one frame.
   * 4. Every joint leaving `mesh` null still forges, which is the contract every
   *    prop authored before the reference existed was written against.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios identify a prop-owned driven part, its lowered node identity, unknown and duplicate part claims, and legacy null part references.
   * @evidence contracts/development/testing.md#behavioral-verification The test forges each joint/part combination, lowers the admitted scene to nodes and observes the real driven part on the placement child. It compares the addressed failure for unknown and duplicated ownership.
   * @evidence contracts/development/testing.md#independent-expectations The model declares panel and no sash. A previously bound part cannot belong to a second joint. The authored placement and hinge IDs determine the target child, and an omitted mesh adds no part association.
   */
  test("a prop joint may name the part it drives, and `forgeProp` holds that name to the prop's own model", (): void => {
    const driven: IAutoMoviePropSpec = drives(1, "panel");
    const forged: IAutoMovieForgedProp = AutoMovieEngineProp.forgeProp(driven);
    assert.equal(forged.success, true, "a hinge driving a declared part forges");
    const lowered: IAutoMovieNode[] = AutoMovieEngineResolve.sceneToNodes({
      scene: {
        id: "hall",
        name: null,
        nodes: [
          {
            id: "frontDoor",
            model: "door",
            transform: {
              translation: { x: 0, y: 0, z: 0 },
              rotation: { x: 0, y: 0, z: 0, w: 1 },
              scale: { x: 1, y: 1, z: 1 },
            },
            motion: null,
            pose: null,
          },
        ],
        cameras: [],
        lights: [],
      },
      props: { door: driven },
    });
    assert.deepEqual(lowered
        .filter((node: IAutoMovieNode): boolean => node.mesh !== null)
        .map((node: IAutoMovieNode): (string | null)[] => [node.id, node.mesh]), [[AutoMovieEngineResolve.placementChildNode("frontDoor", "hinge"), "panel"]], "the driving joint lowers under the placement, carrying its part");

    const unknown: IAutoMovieForgedProp = AutoMovieEngineProp.forgeProp(
      drives(1, "sash"),
    );
    assert.ok(hasViolation(unknown, "type", "$input.articulation.nodes[1].mesh"), "a joint driving a part the model does not declare violates");
    assert.equal(unknown.success === false
        ? unknown.errors.filter(
            (violation: IAutoMovieConstraintViolation): boolean =>
              violation.path.endsWith(".mesh"),
          ).length
        : 0, 1, "only the joint that named it is blamed");

    const twice: IAutoMovieForgedProp = AutoMovieEngineProp.forgeProp(
      withNodes((nodes: IAutoMovieNode[]): IAutoMovieNode[] =>
        nodes.map((node: IAutoMovieNode, i: number): IAutoMovieNode =>
          i === 1 || i === 2 ? { ...node, mesh: "panel" } : node,
        ),
      ),
    );
    assert.ok(hasViolation(twice, "type", "$input.articulation.nodes[2].mesh"), "a part claimed by two joints violates at the second claim");
    assert.deepEqual(namedFacts([
        ["refused", (): boolean => twice.success === false],
        [
          "namesFirstClaim",
          (): boolean =>
            twice.success === false &&
            twice.errors.some(
              (violation: IAutoMovieConstraintViolation): boolean =>
                violation.expected.includes("$input.articulation.nodes[1]"),
            ),
        ],
      ]), { refused: true, namesFirstClaim: true }, "the refusal names the joint that claimed it first");

    assert.equal(AutoMovieEngineProp.forgeProp(createDoorPropSpec()).success, true, "a prop whose joints drive nothing still forges");
  });

  test("reports independent authored driver defects before resolving the staged graph", (): void => {
    const spec: IAutoMoviePropSpec = createDoorPropSpec();
    const articulation = spec.articulation!;
    assert.ok(AutoMovieEngineProp.forgeProp(spec).success);
    const result = AutoMovieEngineProp.forgeProp({
      ...spec,
      articulation: {
        ...articulation,
        profile: {
          ...articulation.profile,
          drivers: [
            ...articulation.profile.drivers,
            {
              type: "copy",
              owner: "pivot",
              source: "mirror",
              rotation: true,
              translation: false,
              scale: false,
              influence: -1,
            },
            {
              type: "aim",
              owner: "mirror",
              target: "pivot",
              aimAxis: { x: 0, y: 0, z: 0 },
              upAxis: { x: 0, y: 1, z: 0 },
              worldUp: { x: 0, y: 0, z: 0 },
              influence: 2,
            },
            {
              type: "driven",
              source: { kind: "node", node: "mirror", path: "weights" },
              output: { kind: "node", node: "pivot", path: "weights" },
            },
            {
              type: "driven",
              source: { kind: "node", node: "pivot", path: "weights" },
              output: { kind: "node", node: "mirror", path: "translation" },
              curve: { points: [{ source: 1, output: 1 }, { source: 0, output: 2 }] },
            },
            {
              type: "ik",
              solver: "ccd",
              chain: ["pivot"],
              goal: "mirror",
              pole: null,
              iterations: 0,
              influence: 1,
            },
          ],
        },
      },
    });
    assert.ok(!result.success);
    assert.equal(result.value, null);
    assert.deepEqual(
      result.errors.map(({ kind, path, value }) => [kind, path, value]),
      [
        ["range", "$input.articulation.profile.drivers[1].influence", -1],
        ["range", "$input.articulation.profile.drivers[2].influence", 2],
        ["range", "$input.articulation.profile.drivers[2].aimAxis", { x: 0, y: 0, z: 0 }],
        ["range", "$input.articulation.profile.drivers[2].worldUp", { x: 0, y: 0, z: 0 }],
        ["type", "$input.articulation.profile.drivers[3].inRange", undefined],
        ["type", "$input.articulation.profile.drivers[3].outRange", undefined],
        ["type", "$input.articulation.profile.drivers[4].output", { kind: "node", node: "mirror", path: "translation" }],
        ["temporal", "$input.articulation.profile.drivers[4].curve.points[1].source", 0],
        ["range", "$input.articulation.profile.drivers[5].iterations", 0],
        ["range", "$input.articulation.profile.drivers[5].chain", ["pivot"]],
        ["type", "$input.articulation.profile.drivers[0]", [0, 1, 0]],
      ],
    );
  });

  /**
   * The authored-data-to-executable-constraint round trip: a door forged by
   * forgeProp, not hand-assembled, drives resolveFrame, and the constraint the
   * author declared as data clamps and reports while the declared driver drives.
   * This is the #603 promise made whole: an agent ships a spec, the engine
   * enforces it.
   *
   * Scenarios:
   *
   * 1. The forged spec passes the gates, and its articulation feeds resolveFrame
   *    directly: an in-range 90° swing produces no violations and the mirror node
   *    has the expected X/Z components of its world X basis.
   * 2. An over-limit 150° swing clamps to the 110° endpoint within `1e-6`, the
   *    hinge's world X basis lands at `(cos110°, 0, −sin110°)`, with the
   *    violations tagged by the forged profile's id.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the authored spec-to-resolver boundary, the admitted hinge angle, the applied limit and the addressed profile warning.
   * @evidence contracts/development/testing.md#behavioral-verification The test forges the data-authored door and supplies its articulation directly to resolveFrame for both in-range and excess angles. It reads the resulting mirror-node basis and constraints.
   * @evidence contracts/development/testing.md#independent-expectations The declared upper bound is 110 degrees. Its world X basis components are cos(110 degrees), zero and negative sin(110 degrees). The 90-degree input stays within range and the 150-degree input must resolve to the declared endpoint.
   */
  test("the authored-data-to-executable-constraint round trip", (): void => {
    const forged: IAutoMovieForgedProp = AutoMovieEngineProp.forgeProp(
      createDoorPropSpec(),
    );
    assert.equal(forged.success, true, "the door forges");
    if (forged.success !== true) return;
    assert.ok(forged.value !== null);

    const articulation: IAutoMoviePropArticulation = forged.value.articulation!;
    const open: IAutoMovieResolveOutput = AutoMovieEngineResolve.resolveFrame({
      nodes: articulation.nodes,
      clip: swing(90),
      limits: [],
      profiles: [
        { profile: articulation.profile, binding: articulation.binding },
      ],
      seconds: 0,
    });
    assert.equal(open.violations.length, 0, "90° swing passes");
    const mirrorX: [number, number, number] = basisX(
      open.world.get("handleMirror")!,
    );
    assert.ok(nclose(mirrorX[0], 0) && nclose(mirrorX[2], -1), "declared driver mirrors the hinge");

    const slammed: IAutoMovieResolveOutput = AutoMovieEngineResolve.resolveFrame({
      nodes: articulation.nodes,
      clip: swing(150),
      limits: [],
      profiles: [
        { profile: articulation.profile, binding: articulation.binding },
      ],
      seconds: 0,
    });
    assert.deepEqual(namedFacts([
        ["overSwingRefused", (): boolean => slammed.violations.length > 0],
        [
          "taggedByForgedProfile",
          (): boolean =>
            slammed.violations.every(
              (v: IAutoMovieResolveViolation): boolean =>
                v.profile === "door-profile",
            ),
        ],
      ]), { overSwingRefused: true, taggedByForgedProfile: true }, "over-swing violations tagged by the forged profile");
    const cos110: number = Math.cos((110 * Math.PI) / 180);
    const sin110: number = Math.sin((110 * Math.PI) / 180);
    const slammedX: [number, number, number] = basisX(
      slammed.world.get("hinge")!,
    );
    assert.ok(nclose(slammedX[0], cos110) &&
        nclose(slammedX[1], 0) &&
        nclose(slammedX[2], -sin110), "over-swing clamps to the 110° basis within 1e-6");
  });

  /**
   * ForgeProp's gates report every contract breach with a field-located path for
   * the correction round, and, unlike bindProfile's first-throw, the missing
   * boneMap mappings are reported all at once.
   *
   * Scenarios:
   *
   * 1. A model id differing from the node breaks the staging join.
   * 2. An imported origin violates the generated-prop contract.
   * 3. A model with a skeleton is an actor, not a prop: rejected toward forgeCast.
   * 4. An invalid model (zero-extent part) surfaces validateModel's violation
   *    remapped under `$input.model`.
   * 5. Empty articulation nodes violate.
   * 6. A duplicated joint node id violates at the duplicate's path.
   * 7. A parent naming an undeclared node violates.
   * 8. A cyclic parent chain violates.
   * 9. A binding targeting a different profile id violates.
   * 10. A boneMap value naming an undeclared node violates.
   * 11. Both unmapped profile keys are listed in one round (pivot and mirror).
   * 12. Inherited constructor/toString/**proto** properties do not supply a semantic
   *     mapping; an explicit own mapping of the same spelling passes.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios identify the owner paths for model, articulation and binding defects, with inherited and explicit mapping controls.
   * @evidence contracts/development/testing.md#behavioral-verification The test changes a known forge spec one fault at a time and calls the real prop gate. It checks complete findings, missing mapping coverage and a valid explicit binding for inherited-name spellings.
   * @evidence contracts/development/testing.md#independent-expectations Authored IDs and parent edges determine model joins and graph faults independently. Both pivot and mirror are unmapped in the collection case, so both addresses must appear. Only own explicit keys identify a mapping even when their spelling exists on a prototype.
   */
  test("ForgeProp's gates report every contract breach with a field-located path for the correction round, and, unlike bindProfile's first-throw, the missing boneMap mappings are reported all at once", (): void => {
    for (const key of ["constructor", "toString", "__proto__"]) {
      const spec: IAutoMoviePropSpec = createDoorPropSpec();
      if (spec.articulation === null)
        throw new Error("Door fixture must articulate");
      spec.articulation.profile.drivers = [];
      spec.articulation.profile.limits = [
        {
          channel: { kind: "node", node: key, path: "rotation" },
          min: null,
          max: null,
        },
      ];
      spec.articulation.binding.boneMap = {};
      const inherited: IAutoMovieForgedProp = AutoMovieEngineProp.forgeProp(spec);
      assert.ok(inherited.success === false &&
          inherited.errors.some(
            (item: IAutoMovieConstraintViolation): boolean =>
              item.path === "$input.articulation.binding.boneMap" &&
              item.expected.includes(`references "${key}"`) &&
              item.expected.includes("does not map it"),
          ), `inherited semantic key ${key} is not a binding`);
      spec.articulation.binding.boneMap = { [key]: "hinge" };
      assert.equal(AutoMovieEngineProp.forgeProp(spec).success, true, `own semantic key ${key} maps the declared hinge`);
    }
    const wrongId: IAutoMovieForgedProp = broken(
      (s: IAutoMoviePropSpec): IAutoMoviePropSpec => ({
        ...s,
        model: { ...s.model, id: "other" },
      }),
    );
    assert.ok(hasViolation(wrongId, "type", "$input.model.id"), "model id must equal node");

    const importedOrigin: IAutoMovieForgedProp = broken(
      (s: IAutoMoviePropSpec): IAutoMoviePropSpec => ({
        ...s,
        model: { ...s.model, origin: "imported" },
      }),
    );
    assert.ok(hasViolation(importedOrigin, "type", "$input.model.origin"), "imported origin violates");

    const withSkeleton: IAutoMovieForgedProp = broken(
      (s: IAutoMoviePropSpec): IAutoMoviePropSpec => ({
        ...s,
        model: { ...s.model, skeleton: createSkeleton() },
      }),
    );
    assert.ok(hasViolation(withSkeleton, "type", "$input.model.skeleton"), "a skeleton makes it an actor, not a prop");

    const badPart: IAutoMovieForgedProp = broken(
      (s: IAutoMoviePropSpec): IAutoMoviePropSpec => ({
        ...s,
        model: {
          ...s.model,
          parts: s.model.parts.map(
            (p: IAutoMovieModelPart): IAutoMovieModelPart => ({
              ...p,
              geometry: {
                type: "primitive",
                shape: { type: "box", width: 0, height: 1, depth: 1 },
              },
            }),
          ),
        },
      }),
    );
    assert.ok(hasViolation(badPart, "range", "$input.model.parts[0]"), "validateModel violations remap under $input.model");

    const noNodes: IAutoMovieForgedProp = broken(
      (s: IAutoMoviePropSpec): IAutoMoviePropSpec => ({
        ...s,
        articulation: { ...s.articulation!, nodes: [] },
      }),
    );
    assert.ok(hasViolation(noNodes, "type", "$input.articulation.nodes"), "empty articulation nodes violate");

    const dupNode: IAutoMovieForgedProp = broken(
      (s: IAutoMoviePropSpec): IAutoMoviePropSpec => ({
        ...s,
        articulation: {
          ...s.articulation!,
          nodes: [...s.articulation!.nodes, s.articulation!.nodes[1]!],
        },
      }),
    );
    assert.ok(hasViolation(dupNode, "type", ".nodes[3].id"), "duplicate joint node id violates");

    const badParent: IAutoMovieForgedProp = broken(
      (s: IAutoMoviePropSpec): IAutoMoviePropSpec => ({
        ...s,
        articulation: {
          ...s.articulation!,
          nodes: s.articulation!.nodes.map(
            (n: IAutoMovieNode, i: number): IAutoMovieNode =>
              i === 1 ? { ...n, parent: "ghost" } : n,
          ),
        },
      }),
    );
    assert.ok(hasViolation(badParent, "type", ".nodes[1].parent"), "undeclared parent violates");

    const cyclic: IAutoMovieForgedProp = broken(
      (s: IAutoMoviePropSpec): IAutoMoviePropSpec => ({
        ...s,
        articulation: {
          ...s.articulation!,
          nodes: s.articulation!.nodes.map(
            (n: IAutoMovieNode, i: number): IAutoMovieNode =>
              i === 0 ? { ...n, parent: "hinge" } : n,
          ),
        },
      }),
    );
    assert.ok(hasViolation(cyclic, "type", ".parent"), "cyclic parent chain violates");

    const bindingMismatch: IAutoMovieForgedProp = broken(
      (s: IAutoMoviePropSpec): IAutoMoviePropSpec => ({
        ...s,
        articulation: {
          ...s.articulation!,
          binding: { ...s.articulation!.binding, profile: "other-profile" },
        },
      }),
    );
    assert.ok(hasViolation(bindingMismatch, "type", ".binding.profile"), "binding profile mismatch violates");

    const unknownMapped: IAutoMovieForgedProp = broken(
      (s: IAutoMoviePropSpec): IAutoMoviePropSpec => ({
        ...s,
        articulation: {
          ...s.articulation!,
          binding: {
            ...s.articulation!.binding,
            boneMap: { pivot: "ghost", mirror: "" },
          },
        },
      }),
    );
    assert.ok(hasViolation(unknownMapped, "type", 'boneMap["pivot"]'), "boneMap to an undeclared node violates");

    const unmapped: IAutoMovieForgedProp = broken(
      (s: IAutoMoviePropSpec): IAutoMoviePropSpec => ({
        ...s,
        articulation: {
          ...s.articulation!,
          binding: { ...s.articulation!.binding, boneMap: {} },
        },
      }),
    );
    assert.equal(unmapped.success === false
        ? unmapped.errors.filter(
            (v: IAutoMovieConstraintViolation): boolean =>
              v.expected.includes("does not map it"),
          ).length
        : 0, 2, "both unmapped profile keys listed at once");
  });

  /**
   * A prop may draw a registered external appearance, and stating that reference
   * opens the origin gate exactly as far as the record can be checked: the
   * reference must classify something, the media must be a kind a prop can be,
   * and the builder-sealed byte closure must be internally coherent. Nothing the
   * prop means moves out of the spec, and a prop that names no reference keeps
   * the generated contract it always had, message for message.
   *
   * Scenarios:
   *
   * 1. The imported chair forges and the accepted spec is echoed for the staging
   *    join, carrying its reference, its body, and its seat affordance.
   * 2. Regression on the generated contract: the canonical generated door still
   *    forges, and the same imported model with no reference (absent field and an
   *    explicit `null` alike) still reports the original `origin must be
   *    "generated"` violation verbatim, at the original path.
   * 3. A generated model that cites a reference references bytes nothing draws; it
   *    is refused by name.
   * 4. A reference with no bytes behind it is refused: a null `asset`, and an absent
   *    builder-sealed closure, which stops the closure gates rather than
   *    reporting each of them against a record that is not there.
   * 5. Wrong media is refused: a humanoid ingest profile is a performer and goes
   *    through forgeCast, a rigid appearance maps no humanoid bones, and neither
   *    does any of its levels.
   * 6. The sealed byte ledger is refused when a path is blank, when one path is
   *    sealed twice, and when a digest is not `sha256:` plus 64 lowercase hex
   *    digits; the boundary case of 63 digits and the case of uppercase digits
   *    are each refused.
   * 7. The LOD closure is refused when a level repeats, when a level disagrees with
   *    the appearance's profile, when a level's digest is malformed, when a level
   *    reads a path the ledger seals under a different digest (and a malformed
   *    digest is not also reported as that disagreement), when a level binds
   *    bytes the ledger does not cover, when there is no hero at all, and when
   *    the hero binds bytes other than the ones the prop draws.
   * 8. An imported appearance changes none of the other prop contracts: a skeleton
   *    still makes it an actor, a model id still has to equal the node,
   *    `validateModel` still judges the deterministic proxy it left behind, and
   *    the door's own hinge articulation both rides on it and is still gated on
   *    it, so the reference buys the pixels and not an exemption.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios identify registered prop media, original generated behavior and errors for appearance, byte ledger, LOD closure and underlying prop geometry.
   * @evidence contracts/development/testing.md#behavioral-verification The test forges genuine prepared imported and generated specs and checks the accepted join and the exact reported paths on changed media records. It also varies the body, model and articulation beneath a valid appearance.
   * @evidence contracts/development/testing.md#independent-expectations The registered chair's rigid profile and sealed paths/digests establish its byte and level identity. Empty or repeated paths and invalid digest syntax break independent prerequisites. Imported bytes change only appearance, so the same generated-prop authorship and physical proxy requirements still determine ordinary model and joint results.
   */
  test("a prop may draw a registered external appearance, and stating that reference opens the origin gate exactly as far as the record can be checked", (): void => {
    const forged: IAutoMovieForgedProp = AutoMovieEngineProp.forgeProp(
      createImportedPropSpec(),
    );
    assert.ok(forged.success === true && forged.value !== null &&
        forged.value.node === "chair" &&
        forged.value.modelRef === "chair-model" &&
        forged.value.model.origin === "imported" &&
        forged.value.model.body !== null &&
        forged.value.model.body !== undefined &&
        nclose(forged.value.model.body.mass, 6, 0) &&
        forged.value.model.affordances?.[0]?.kind === "stack-top", "an imported chair forges");

    assert.deepEqual(namedFacts([
        [
          "generatedDoorStillForges",
          (): boolean =>
            AutoMovieEngineProp.forgeProp(createDoorPropSpec()).success,
        ],
        [
          "importedWithoutReferenceIsRefusedVerbatim",
          (): boolean => {
            const spec: IAutoMoviePropSpec = createImportedPropSpec();
            delete spec.modelRef;
            const result: IAutoMovieForgedProp =
              AutoMovieEngineProp.forgeProp(spec);
            return (
              result.success === false &&
              result.errors.some(
                (item: IAutoMovieConstraintViolation): boolean =>
                  item.path === "$input.model.origin" &&
                  item.expected ===
                    'a forged prop\'s origin must be "generated", but was "imported"',
              )
            );
          },
        ],
        [
          "anExplicitNullReferenceIsTheSameSilence",
          (): boolean => {
            const spec: IAutoMoviePropSpec = createImportedPropSpec();
            spec.modelRef = null;
            const result: IAutoMovieForgedProp =
              AutoMovieEngineProp.forgeProp(spec);
            return (
              result.success === false &&
              result.errors.some(
                (item: IAutoMovieConstraintViolation): boolean =>
                  item.path === "$input.model.origin" &&
                  item.expected ===
                    'a forged prop\'s origin must be "generated", but was "imported"',
              )
            );
          },
        ],
        [
          "aGeneratedPropNamingNoReferenceIsNotJudgedAsImported",
          (): boolean => {
            const spec: IAutoMoviePropSpec = createDoorPropSpec();
            const result: IAutoMovieForgedProp =
              AutoMovieEngineProp.forgeProp(spec);
            return result.success === true && (spec.modelRef ?? null) === null;
          },
        ],
      ]), {
        generatedDoorStillForges: true,
        importedWithoutReferenceIsRefusedVerbatim: true,
        anExplicitNullReferenceIsTheSameSilence: true,
        aGeneratedPropNamingNoReferenceIsNotJudgedAsImported: true,
      }, "a prop naming no reference keeps the generated contract");

    assert.deepEqual(namedFacts([
        [
          "generatedModelCitingAReference",
          (): boolean =>
            refuses(
              (spec: IAutoMoviePropSpec): string =>
                (spec.model.origin = "generated"),
              "$input.model.origin",
              'its origin must be "imported", but was "generated"',
            ),
        ],
        [
          "nullAsset",
          (): boolean =>
            refuses(
              (spec: IAutoMoviePropSpec): null => (spec.model.asset = null),
              "$input.model.asset",
              "must name the binary payload",
            ),
        ],
        [
          "absentSealedClosure",
          (): boolean =>
            refuses(
              (spec: IAutoMoviePropSpec): boolean => delete spec.model.imported,
              "$input.model.imported",
              "carries no builder-sealed ingest closure",
            ),
        ],
        [
          "anAbsentClosureStopsTheClosureGates",
          (): boolean => {
            const spec: IAutoMoviePropSpec = createImportedPropSpec();
            delete spec.model.imported;
            const result: IAutoMovieForgedProp =
              AutoMovieEngineProp.forgeProp(spec);
            return (
              result.success === false &&
              result.errors.every(
                (item: IAutoMovieConstraintViolation): boolean =>
                  !item.path.startsWith("$input.model.imported."),
              )
            );
          },
        ],
      ]), {
        generatedModelCitingAReference: true,
        nullAsset: true,
        absentSealedClosure: true,
        anAbsentClosureStopsTheClosureGates: true,
      }, "the reference itself, and the bytes behind it, are gated");

    assert.deepEqual(namedFacts([
        [
          "humanoidProfileIsAPerformer",
          (): boolean =>
            refuses(
              (spec: IAutoMoviePropSpec): void => {
                spec.model.imported!.profile = "vrm-humanoid-v1";
                spec.model.imported!.lod[0]!.profile = "vrm-humanoid-v1";
              },
              "$input.model.imported.profile",
              "goes through forgeCast",
            ),
        ],
        [
          "appearanceMappingHumanoidBones",
          (): boolean =>
            refuses(
              (spec: IAutoMoviePropSpec): number =>
                spec.model.imported!.humanoidBones.push({
                  bone: "hips",
                  node: 3,
                  weighted: true,
                }),
              "$input.model.imported.humanoidBones",
              "maps no humanoid bones",
            ),
        ],
        [
          "levelMappingHumanoidBones",
          (): boolean =>
            refuses(
              (spec: IAutoMoviePropSpec): number =>
                spec.model.imported!.lod[0]!.humanoidBones.push({
                  bone: "hips",
                  node: 3,
                  weighted: false,
                }),
              "$input.model.imported.lod[0].humanoidBones",
              "maps no humanoid bones",
            ),
        ],
        [
          "blankLedgerPath",
          (): boolean =>
            refuses(
              (spec: IAutoMoviePropSpec): string =>
                (spec.model.imported!.assets[1]!.path = " "),
              "$input.model.imported.assets[1].path",
              "non-empty project-relative path",
            ),
        ],
        [
          "duplicatedLedgerPath",
          (): boolean =>
            refuses(
              (spec: IAutoMoviePropSpec): number =>
                spec.model.imported!.assets.push({
                  path: HERO_BYTES,
                  digest: digest("c"),
                }),
              "$input.model.imported.assets[2].path",
              "is declared twice",
            ),
        ],
        [
          "aBlankPathIsNotAlsoCalledADuplicate",
          (): boolean => {
            const spec: IAutoMoviePropSpec = createImportedPropSpec();
            spec.model.imported!.assets[0]!.path = "";
            spec.model.imported!.assets[1]!.path = "";
            const result: IAutoMovieForgedProp =
              AutoMovieEngineProp.forgeProp(spec);
            return (
              result.success === false &&
              result.errors.every(
                (item: IAutoMovieConstraintViolation): boolean =>
                  !item.expected.includes("is declared twice"),
              )
            );
          },
        ],
        [
          "shortLedgerDigest",
          (): boolean =>
            refuses(
              (spec: IAutoMoviePropSpec): string =>
                (spec.model.imported!.assets[1]!.digest = `sha256:${"b".repeat(63)}`),
              "$input.model.imported.assets[1].digest",
              "64 lowercase hexadecimal digits",
            ),
        ],
        [
          "uppercaseLedgerDigest",
          (): boolean =>
            refuses(
              (spec: IAutoMoviePropSpec): string =>
                (spec.model.imported!.assets[1]!.digest = `sha256:${"B".repeat(64)}`),
              "$input.model.imported.assets[1].digest",
              "64 lowercase hexadecimal digits",
            ),
        ],
      ]), {
        humanoidProfileIsAPerformer: true,
        appearanceMappingHumanoidBones: true,
        levelMappingHumanoidBones: true,
        blankLedgerPath: true,
        duplicatedLedgerPath: true,
        aBlankPathIsNotAlsoCalledADuplicate: true,
        shortLedgerDigest: true,
        uppercaseLedgerDigest: true,
      }, "wrong media and a malformed byte ledger are refused");

    assertFilmImportedLodClosure({
      createImportedPropSpec,
      refuses,
      tolerated,
      digest,
      SIDECAR_BYTES,
    });

    assert.deepEqual(namedFacts([
        [
          "aSkeletonStillMakesItAnActor",
          (): boolean =>
            refuses(
              (spec: IAutoMoviePropSpec): IAutoMovieSkeleton =>
                (spec.model.skeleton = createSkeleton()),
              "$input.model.skeleton",
              "riggable actors go through forgeCast",
            ),
        ],
        [
          "theModelIdStillHasToEqualTheNode",
          (): boolean =>
            refuses(
              (spec: IAutoMoviePropSpec): string =>
                (spec.model.id = "chair-model"),
              "$input.model.id",
              "the staged scene joins on it",
            ),
        ],
        [
          "validateModelStillJudgesTheProxy",
          (): boolean =>
            refuses(
              (
                spec: IAutoMoviePropSpec,
              ): {
                type: "primitive";
                shape: {
                  type: "box";
                  width: number;
                  height: number;
                  depth: number;
                };
              } =>
                (spec.model.parts[0]!.geometry = {
                  type: "primitive",
                  shape: { type: "box", width: 0, height: 0.9, depth: 0.5 },
                }),
              "$input.model.parts[0].geometry.shape.width",
              "must be > 0",
            ),
        ],
        [
          "anImportedPropMayStillArticulate",
          (): boolean =>
            tolerated(
              (spec: IAutoMoviePropSpec): IAutoMoviePropArticulation | null =>
                (spec.articulation = createDoorPropSpec().articulation),
            ),
        ],
        [
          "andItsArticulationIsStillGated",
          (): boolean =>
            refuses(
              (spec: IAutoMoviePropSpec): void => {
                const articulation: IAutoMoviePropArticulation =
                  createDoorPropSpec().articulation!;
                articulation.binding.boneMap.pivot = "ghost";
                spec.articulation = articulation;
              },
              '$input.articulation.binding.boneMap["pivot"]',
              "which is not a declared articulation node",
            ),
        ],
      ]), {
        aSkeletonStillMakesItAnActor: true,
        theModelIdStillHasToEqualTheNode: true,
        validateModelStillJudgesTheProxy: true,
        anImportedPropMayStillArticulate: true,
        andItsArticulationIsStillGated: true,
      }, "every other prop contract still holds over an imported appearance");
  });
});

describe("AutoMovieEngineProp.validatePropPlacements", (): void => {
  /**
   * Semantic placement keeps the original furnished-room and legacy compatibility
   * inputs.
   *
   * Scenarios:
   *
   * 1. Accept the full furnished room with its support and building relations.
   * 2. Reversing props and set pieces preserves forward-reference admission.
   * 3. A placementless legacy sculpture needs no building environment.
   * 4. Empty prop, set and environment registries remain valid.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the furnished-room support and building relations, forward-reference order, placementless legacy prop and empty registries.
   * @evidence contracts/development/testing.md#behavioral-verification The test validates the full prepared room and its reordered props and set pieces, then independently validates an unplaced legacy object and empty inputs.
   * @evidence contracts/development/testing.md#independent-expectations The fixture authors a support and environment for every dependent placement. Reordering declarations does not change their IDs or authored physical relations. The legacy sculpture declares no placement requirement and the empty case has no dependent entries.
   */
  test("semantic placement keeps the original furnished-room and legacy compatibility inputs", (): void => {
    const scenario: {
      validate: (
        props?: IAutoMoviePropSpec[],
        set?: IAutoMovieStageSetPiece[],
        builtEnvironments?: IAutoMovieBuiltEnvironment[],
      ) => IAutoMovieConstraintValidation;
      violated: (
        mutate: (
          props: IAutoMoviePropSpec[],
          set: IAutoMovieStageSetPiece[],
          environments: IAutoMovieBuiltEnvironment[],
        ) => void,
        path: string,
        message?: string,
      ) => boolean;
      tolerated: (
        mutate: (
          props: IAutoMoviePropSpec[],
          set: IAutoMovieStageSetPiece[],
          environments: IAutoMovieBuiltEnvironment[],
        ) => void,
      ) => boolean;
      TABLE: number;
      LAMP: number;
      SCONCE: number;
      CHARGER: number;
      PENDANT: number;
      CHIME: number;
      CABINET: number;
      DOOR: number;
      CRATE: number;
      SCULPTURE: number;
    } = createFilmPropPlacementScenario();
    const {
      validate,
      SCULPTURE,
    }: {
      validate: (
        props?: IAutoMoviePropSpec[],
        set?: IAutoMovieStageSetPiece[],
        builtEnvironments?: IAutoMovieBuiltEnvironment[],
      ) => IAutoMovieConstraintValidation;
      violated: (
        mutate: (
          props: IAutoMoviePropSpec[],
          set: IAutoMovieStageSetPiece[],
          environments: IAutoMovieBuiltEnvironment[],
        ) => void,
        path: string,
        message?: string,
      ) => boolean;
      tolerated: (
        mutate: (
          props: IAutoMoviePropSpec[],
          set: IAutoMovieStageSetPiece[],
          environments: IAutoMovieBuiltEnvironment[],
        ) => void,
      ) => boolean;
      TABLE: number;
      LAMP: number;
      SCONCE: number;
      CHARGER: number;
      PENDANT: number;
      CHIME: number;
      CABINET: number;
      DOOR: number;
      CRATE: number;
      SCULPTURE: number;
    } = scenario;
    assert.equal(validate().success, true, "the furnished room resolves");
    assert.equal(validate(propRegistry().reverse(), propSet().reverse()).success, true, "forward references are declaration-order independent");
    assert.equal(validate([sculpture()], [propSet()[SCULPTURE]!], []).success, true, "a legacy registry without placements stays compatible");
    assert.equal(validate([], [], []).success, true, "empty registries stay compatible");
  });

  /**
   * Every original refusal keeps the exact adjacent accepted or unmeasurable
   * boundary.
   *
   * Scenarios:
   *
   * 1. Keep all seventeen original contact, clearance, passage, support, ambiguous,
   *    cyclic and degenerate outcomes without changing tolerances.
   * 2. A declared contact between `(a, b\u0000c)` remains valid, while its colliding
   *    legacy key must not exempt the separate overlapping pair `(a\u0000b, c)`.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios identify the original contact and support boundaries and a pair-key collision between distinct authored pairs containing NUL.
   * @evidence contracts/development/testing.md#behavioral-verification The test sends each prepared alternative through placement validation and compares exact accepted or refused findings. It varies pair IDs so one explicit contact coexists with a separately overlapping pair.
   * @evidence contracts/development/testing.md#independent-expectations Retained fixture dimensions and authored tolerances independently determine grazing, support and unmeasurable outcomes. The NUL-containing tuples are distinct despite their old flattened spelling, so declared contact for one cannot exempt the other.
   */
  test("every original refusal keeps the exact adjacent accepted or unmeasurable boundary", (): void => {
    const scenario: {
      validate: (
        props?: IAutoMoviePropSpec[],
        set?: IAutoMovieStageSetPiece[],
        builtEnvironments?: IAutoMovieBuiltEnvironment[],
      ) => IAutoMovieConstraintValidation;
      violated: (
        mutate: (
          props: IAutoMoviePropSpec[],
          set: IAutoMovieStageSetPiece[],
          environments: IAutoMovieBuiltEnvironment[],
        ) => void,
        path: string,
        message?: string,
      ) => boolean;
      tolerated: (
        mutate: (
          props: IAutoMoviePropSpec[],
          set: IAutoMovieStageSetPiece[],
          environments: IAutoMovieBuiltEnvironment[],
        ) => void,
      ) => boolean;
      TABLE: number;
      LAMP: number;
      SCONCE: number;
      CHARGER: number;
      PENDANT: number;
      CHIME: number;
      CABINET: number;
      DOOR: number;
      CRATE: number;
      SCULPTURE: number;
    } = createFilmPropPlacementScenario();
    const {
      validate,
      tolerated,
      TABLE,
      LAMP,
      SCONCE,
      CHARGER,
      PENDANT,
      CABINET,
      DOOR,
      CRATE,
      SCULPTURE,
    }: {
      validate: (
        props?: IAutoMoviePropSpec[],
        set?: IAutoMovieStageSetPiece[],
        builtEnvironments?: IAutoMovieBuiltEnvironment[],
      ) => IAutoMovieConstraintValidation;
      violated: (
        mutate: (
          props: IAutoMoviePropSpec[],
          set: IAutoMovieStageSetPiece[],
          environments: IAutoMovieBuiltEnvironment[],
        ) => void,
        path: string,
        message?: string,
      ) => boolean;
      tolerated: (
        mutate: (
          props: IAutoMoviePropSpec[],
          set: IAutoMovieStageSetPiece[],
          environments: IAutoMovieBuiltEnvironment[],
        ) => void,
      ) => boolean;
      TABLE: number;
      LAMP: number;
      SCONCE: number;
      CHARGER: number;
      PENDANT: number;
      CHIME: number;
      CABINET: number;
      DOOR: number;
      CRATE: number;
      SCULPTURE: number;
    } = scenario;
    assert.deepEqual(namedFacts([
        [
          "exactContactIsNotOccupancy",
          (): boolean =>
            tolerated(
              (
                _props: IAutoMoviePropSpec[],
                set: IAutoMovieStageSetPiece[],
              ): { x: number; y: number; z: number } =>
                (set[PENDANT]!.position = { x: 0, y: 2.6, z: -2 }),
            ),
        ],
        [
          "declaredContactMayOverlap",
          (): boolean =>
            tolerated(
              (
                _props: IAutoMoviePropSpec[],
                set: IAutoMovieStageSetPiece[],
              ): { x: number; y: number; z: number } =>
                (set[CHARGER]!.position = { x: 0, y: 0.15, z: 0 }),
            ),
        ],
        [
          "cellLessSpaceContainsAnything",
          (): boolean =>
            tolerated(
              (
                _props: IAutoMoviePropSpec[],
                set: IAutoMovieStageSetPiece[],
              ): { x: number; y: number; z: number } =>
                (set[CRATE]!.position = { x: 900, y: 900, z: 900 }),
            ),
        ],
        [
          "unfilledOpeningNeverBlocks",
          (): boolean =>
            tolerated(
              (
                props: IAutoMoviePropSpec[],
                set: IAutoMovieStageSetPiece[],
                environments: IAutoMovieBuiltEnvironment[],
              ): void => {
                environments[0]!.openings[0]!.fill = null;
                props.splice(DOOR, 1);
                set.splice(DOOR, 1);
                set[SCONCE]!.position = { x: 3.9, y: 1, z: 0 };
              },
            ),
        ],
        [
          "unmodelledFillNeverBlocks",
          (): boolean =>
            tolerated(
              (
                props: IAutoMoviePropSpec[],
                set: IAutoMovieStageSetPiece[],
                environments: IAutoMovieBuiltEnvironment[],
              ): void => {
                environments[0]!.models = [];
                props.splice(DOOR, 1);
                set.splice(DOOR, 1);
                set[SCONCE]!.position = { x: 3.9, y: 1, z: 0 };
              },
            ),
        ],
        [
          "placementlessPropIsNeitherJudgedNorCounted",
          (): boolean =>
            tolerated(
              (
                _props: IAutoMoviePropSpec[],
                set: IAutoMovieStageSetPiece[],
              ): { x: number; y: number; z: number } =>
                (set[SCULPTURE]!.position = { x: 0, y: 0.3, z: 0.3 }),
            ),
        ],
        [
          "clearanceOverInvalidBoxDoesNotThrow",
          (): boolean => {
            const props: IAutoMoviePropSpec[] = propRegistry();
            const set: IAutoMovieStageSetPiece[] = propSet();
            const environments: IAutoMovieBuiltEnvironment[] = [
              propEnvironment(),
            ];
            props[LAMP]!.placement!.clearance[0]!.min.x =
              props[LAMP]!.placement!.clearance[0]!.max.x + 1;
            set[CHARGER]!.position = { x: 1.5, y: 0.9, z: 0 };
            const result: IAutoMovieConstraintValidation = validate(
              props,
              set,
              environments,
            );
            return (
              result.success === false &&
              result.errors.some(
                (item: IAutoMovieConstraintViolation): boolean =>
                  item.path === "$input.props[1].placement.clearance[0].x",
              ) &&
              result.errors.every(
                (item: IAutoMovieConstraintViolation): boolean =>
                  !item.expected.includes("intersects staged prop"),
              )
            );
          },
        ],
        [
          "withoutThatFootprintTheSameGapIsClear",
          (): boolean =>
            tolerated(
              (
                props: IAutoMoviePropSpec[],
                set: IAutoMovieStageSetPiece[],
              ): void => {
                props[CABINET]!.placement!.footprint = null;
                set[SCONCE]!.position = { x: -4, y: 0.3, z: 3.8 };
              },
            ),
        ],
        [
          "degenerateFootprintIsNotAlsoMismeasured",
          (): boolean => {
            const props: IAutoMoviePropSpec[] = propRegistry();
            const set: IAutoMovieStageSetPiece[] = propSet();
            const environments: IAutoMovieBuiltEnvironment[] = [
              propEnvironment(),
            ];
            props[CABINET]!.placement!.footprint!.min.x =
              props[CABINET]!.placement!.footprint!.max.x + 1;
            const result: IAutoMovieConstraintValidation = validate(
              props,
              set,
              environments,
            );
            return (
              result.success === false &&
              result.errors.some(
                (item: IAutoMovieConstraintViolation): boolean =>
                  item.path === "$input.props[6].placement.footprint.x",
              ) &&
              result.errors.every(
                (item: IAutoMovieConstraintViolation): boolean =>
                  !item.expected.includes("leaves logical space"),
              )
            );
          },
        ],
        [
          "relationsAcrossTwoBuildingsMeasureNothing",
          (): boolean =>
            tolerated(
              (
                props: IAutoMoviePropSpec[],
                _set: IAutoMovieStageSetPiece[],
                environments: IAutoMovieBuiltEnvironment[],
              ): void => {
                environments.push(propEnvironment("annexe"));
                props[CABINET]!.placement!.relations.splice(0, 1);
                const target: IAutoMoviePropRelationTarget =
                  props[CABINET]!.placement!.relations[0]!.target;
                if (target.kind === "boundary") target.environment = "annexe";
              },
            ),
        ],
        [
          "propAffordanceAloneLocatesNothing",
          (): boolean =>
            tolerated((props: IAutoMoviePropSpec[]): IAutoMoviePropRelation[] =>
              props[LAMP]!.placement!.relations.splice(0, 1),
            ),
        ],
        [
          "supportingPropWithoutPlacementMakesNoClaim",
          (): boolean =>
            tolerated(
              (props: IAutoMoviePropSpec[]): boolean =>
                delete props[TABLE]!.placement,
            ),
        ],
        [
          "cyclicElementParentDoesNotHang",
          (): boolean =>
            tolerated(
              (
                _props: IAutoMoviePropSpec[],
                _set: IAutoMovieStageSetPiece[],
                environments: IAutoMovieBuiltEnvironment[],
              ): void => {
                environments[0]!.elements = environments[0]!.elements.map(
                  (element: IAutoMovieBuiltElement): IAutoMovieBuiltElement =>
                    element.id === "root"
                      ? { ...element, parent: "door-leaf" }
                      : element,
                );
              },
            ),
        ],
        [
          "aRuledPatchIsRestedOnAtItsOwnHeight",
          (): boolean =>
            tolerated(
              (
                props: IAutoMoviePropSpec[],
                set: IAutoMovieStageSetPiece[],
              ): void => {
                props[CABINET]!.placement!.relations[0] = inSpace("annex");
                const target: IAutoMoviePropRelationTarget =
                  props[CABINET]!.placement!.relations[2]!.target;
                if (target.kind === "surface") target.surface = "annex-floor";
                set[CABINET]!.position = { x: 7.5, y: 0.8, z: 0 };
              },
            ),
        ],
        [
          "aTopStagedEdgeOnIsNotJudged",
          (): boolean =>
            tolerated(
              (
                _props: IAutoMoviePropSpec[],
                set: IAutoMovieStageSetPiece[],
              ): void => {
                set[TABLE]!.rotation = {
                  x: Math.SQRT1_2,
                  y: 0,
                  z: 0,
                  w: Math.SQRT1_2,
                };
                set[TABLE]!.position = { x: 0, y: 0.1, z: 0 };
              },
            ),
        ],
        [
          "anAmbiguousHostBearsNothing",
          (): boolean => {
            const props: IAutoMoviePropSpec[] = propRegistry();
            const set: IAutoMovieStageSetPiece[] = propSet();
            const environments: IAutoMovieBuiltEnvironment[] = [
              propEnvironment(),
            ];
            props.push(props[TABLE]!);
            set[LAMP]!.position.y = 1.2;
            const result: IAutoMovieConstraintValidation = validate(
              props,
              set,
              environments,
            );
            return (
              result.success === false &&
              result.errors.some(
                (item: IAutoMovieConstraintViolation): boolean =>
                  item.path ===
                    "$input.props[1].placement.relations[1].target.prop" &&
                  item.expected.includes("ambiguous"),
              ) &&
              result.errors.every(
                (item: IAutoMovieConstraintViolation): boolean =>
                  !item.expected.includes("floats above"),
              )
            );
          },
        ],
        [
          "selfSupportIsNamedRatherThanMeasured",
          (): boolean => {
            const props: IAutoMoviePropSpec[] = propRegistry();
            const set: IAutoMovieStageSetPiece[] = propSet();
            const environments: IAutoMovieBuiltEnvironment[] = [
              propEnvironment(),
            ];
            props[TABLE]!.placement!.relations[1] = {
              kind: "on-support",
              target: {
                kind: "prop-affordance",
                prop: "table",
                affordance: "top",
              },
            };
            const result: IAutoMovieConstraintValidation = validate(
              props,
              set,
              environments,
            );
            return (
              result.success === false &&
              result.errors.some(
                (item: IAutoMovieConstraintViolation): boolean =>
                  item.path ===
                    "$input.props[0].placement.relations[1].target.prop" &&
                  item.expected.includes("cannot rest on"),
              ) &&
              result.errors.every(
                (item: IAutoMovieConstraintViolation): boolean =>
                  !item.expected.includes("sinks into"),
              )
            );
          },
        ],
      ]), {
        exactContactIsNotOccupancy: true,
        declaredContactMayOverlap: true,
        cellLessSpaceContainsAnything: true,
        unfilledOpeningNeverBlocks: true,
        unmodelledFillNeverBlocks: true,
        placementlessPropIsNeitherJudgedNorCounted: true,
        clearanceOverInvalidBoxDoesNotThrow: true,
        withoutThatFootprintTheSameGapIsClear: true,
        degenerateFootprintIsNotAlsoMismeasured: true,
        relationsAcrossTwoBuildingsMeasureNothing: true,
        propAffordanceAloneLocatesNothing: true,
        supportingPropWithoutPlacementMakesNoClaim: true,
        cyclicElementParentDoesNotHang: true,
        aRuledPatchIsRestedOnAtItsOwnHeight: true,
        aTopStagedEdgeOnIsNotJudged: true,
        anAmbiguousHostBearsNothing: true,
        selfSupportIsNamedRatherThanMeasured: true,
      }, "each refusal has an adjacent case where it must not fire");

    const declaredHost: IAutoMoviePropSpec = table();
    declaredHost.model.id = "a";
    declaredHost.node = "a";
    const declaredGuest: IAutoMoviePropSpec = charger();
    declaredGuest.model.id = "b\u0000c";
    declaredGuest.node = "b\u0000c";
    const contactTarget: IAutoMoviePropRelationTarget =
      declaredGuest.placement!.relations[1]!.target;
    if (contactTarget.kind !== "prop-affordance")
      throw new Error(
        "the canonical charger must declare its table socket attachment",
      );
    contactTarget.prop = declaredHost.node;
    const unrelatedHost: IAutoMoviePropSpec = table();
    unrelatedHost.model.id = "a\u0000b";
    unrelatedHost.node = "a\u0000b";
    const unrelatedGuest: IAutoMoviePropSpec = charger();
    unrelatedGuest.model.id = "c";
    unrelatedGuest.node = "c";
    unrelatedGuest.placement!.relations.splice(1, 1);
    const pairProps: IAutoMoviePropSpec[] = [
      declaredHost,
      declaredGuest,
      unrelatedHost,
      unrelatedGuest,
    ];
    const pairSet: IAutoMovieStageSetPiece[] = [
      {
        node: declaredHost.node,
        model: declaredHost.model.id,
        position: { x: 0, y: 0.3, z: 0 },
      },
      {
        node: declaredGuest.node,
        model: declaredGuest.model.id,
        position: { x: 0, y: 0.15, z: 0 },
      },
      {
        node: unrelatedHost.node,
        model: unrelatedHost.model.id,
        position: { x: 3, y: 0.3, z: 3 },
      },
      {
        node: unrelatedGuest.node,
        model: unrelatedGuest.model.id,
        position: { x: 3, y: 0.15, z: 3 },
      },
    ];
    assert.deepEqual(namedFacts([
        [
          "declaredPairRemainsValid",
          (): boolean =>
            validate(pairProps.slice(0, 2), pairSet.slice(0, 2)).success,
        ],
        [
          "unrelatedPairStillRefused",
          (): boolean => {
            const result: IAutoMovieConstraintValidation = validate(pairProps, pairSet);
            return (
              result.success === false &&
              result.errors.some(
                (item: IAutoMovieConstraintViolation): boolean =>
                  item.kind === "range" &&
                  item.path === "$input.props[3].placement.footprint" &&
                  item.expected.includes("declares no contact with it"),
              )
            );
          },
        ],
      ]), { declaredPairRemainsValid: true, unrelatedPairStillRefused: true }, "declared contact does not exempt a distinct pair with a colliding legacy key");
  });

  /**
   * Every original geometry refusal retains its full addressed field and adjacent
   * physical contract.
   *
   * Scenarios:
   *
   * 1. Refuse duplicate relations, second occupied spaces/openings, cross-building
   *    fills and support cycles.
   * 2. Locate invalid footprint axes and blank, duplicate, reversed or non-finite
   *    clearances.
   * 3. Refuse containment and opening-fit faults, including a leaf that declares no
   *    occupied space.
   * 4. Detect declared-footprint and ordinary occupancy overlap, blocked clearance,
   *    opening and connector.
   * 5. Distinguish floating, sinking and off-patch support, a second support, and
   *    the corresponding table-top faults.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios identify distinct geometry relations, malformed footprints and clearances, containment and overlap, and support outcomes at both floor and tabletop.
   * @evidence contracts/development/testing.md#behavioral-verification The test validates prepared room variants with modified prop declarations and compares complete addressed geometry findings. It varies physical position and support references without recalculating expected results inside the owner.
   * @evidence contracts/development/testing.md#independent-expectations The authored footprints and transforms determine containment, clearance and overlap. Positions above, below and horizontally off a declared support produce distinct outcomes. Duplicate occupancy, opening and support relationships are separate authoring conflicts with their own source paths.
   */
  test("every original geometry refusal retains its full addressed field and adjacent physical contract", (): void => {
    const scenario: {
      validate: (
        props?: IAutoMoviePropSpec[],
        set?: IAutoMovieStageSetPiece[],
        builtEnvironments?: IAutoMovieBuiltEnvironment[],
      ) => IAutoMovieConstraintValidation;
      violated: (
        mutate: (
          props: IAutoMoviePropSpec[],
          set: IAutoMovieStageSetPiece[],
          environments: IAutoMovieBuiltEnvironment[],
        ) => void,
        path: string,
        message?: string,
      ) => boolean;
      tolerated: (
        mutate: (
          props: IAutoMoviePropSpec[],
          set: IAutoMovieStageSetPiece[],
          environments: IAutoMovieBuiltEnvironment[],
        ) => void,
      ) => boolean;
      TABLE: number;
      LAMP: number;
      SCONCE: number;
      CHARGER: number;
      PENDANT: number;
      CHIME: number;
      CABINET: number;
      DOOR: number;
      CRATE: number;
      SCULPTURE: number;
    } = createFilmPropPlacementScenario();
    assert.deepEqual(namedFacts(createFilmPropPlacementGeometryCases(scenario)), {
        duplicateRelation: true,
        secondOccupiedSpace: true,
        secondFilledOpening: true,
        filledOpeningInAnotherEnvironment: true,
        supportCycle: true,
        footprintAxis: true,
        duplicateClearanceId: true,
        clearanceXOrder: true,
        leavesOccupiedSpace: true,
        doorDoesNotFitOpening: true,
        spacelessLeafIsStillMeasured: true,
        declaredFootprintWidensWhatIsRefused: true,
        occupancyOverlapsUndeclaredProp: true,
        clearanceIntersectsProp: true,
        blocksOpening: true,
        blocksConnector: true,
        floatsAboveItsPatch: true,
        sinksIntoItsPatch: true,
        standsOffItsPatch: true,
        aSecondSupportIsJudgedOnItsOwn: true,
        floatsAboveItsHostTop: true,
        sinksIntoItsHostTop: true,
        standsOffItsHostTop: true,
      }, "multiplicity, bounds and geometry failures are located");
  });

  /**
   * Every original identity refusal retains its full addressed field and adjacent
   * physical contract.
   *
   * Scenarios:
   *
   * 1. Locate duplicate and ambiguous prop, staging and environment identities,
   *    failed forging and missing or mismatched staged joins.
   * 2. Refuse unsupported relation/target combinations and dangling environment,
   *    space, element, boundary, opening and surface references.
   * 3. Distinguish self-support, missing hosts or affordances, and wrong stack-top,
   *    socket or hook kinds.
   * 4. Refuse a building relation or supporting prop in a different environment from
   *    the occupied space.
   * 5. Distinguish NUL-containing target field tuples for both building and
   *    prop-affordance references while still refusing an exact repeated tuple.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios identify duplicate and dangling identities, invalid relation and affordance types, cross-environment joins and exact versus colliding tuple keys.
   * @evidence contracts/development/testing.md#behavioral-verification The test validates the supplied placement variants and observes full addressed findings. It separately submits distinct NUL-containing reference tuples and an exact repeated tuple.
   * @evidence contracts/development/testing.md#independent-expectations Literal authored IDs and their environment namespaces determine all joins. The selected support affordance has a specific kind. A tuple compares its components, so only repeating the tuple itself duplicates the relationship.
   */
  test("every original identity refusal retains its full addressed field and adjacent physical contract", (): void => {
    const scenario: {
      validate: (
        props?: IAutoMoviePropSpec[],
        set?: IAutoMovieStageSetPiece[],
        builtEnvironments?: IAutoMovieBuiltEnvironment[],
      ) => IAutoMovieConstraintValidation;
      violated: (
        mutate: (
          props: IAutoMoviePropSpec[],
          set: IAutoMovieStageSetPiece[],
          environments: IAutoMovieBuiltEnvironment[],
        ) => void,
        path: string,
        message?: string,
      ) => boolean;
      tolerated: (
        mutate: (
          props: IAutoMoviePropSpec[],
          set: IAutoMovieStageSetPiece[],
          environments: IAutoMovieBuiltEnvironment[],
        ) => void,
      ) => boolean;
      TABLE: number;
      LAMP: number;
      SCONCE: number;
      CHARGER: number;
      PENDANT: number;
      CHIME: number;
      CABINET: number;
      DOOR: number;
      CRATE: number;
      SCULPTURE: number;
    } = createFilmPropPlacementScenario();
    assert.deepEqual(namedFacts(createFilmPropPlacementIdentityCases(scenario)), {
        duplicateProp: true,
        ambiguousSupportingProp: true,
        duplicateSet: true,
        duplicateEnvironment: true,
        ambiguousEnvironment: true,
        forgeFailure: true,
        missingStagedPiece: true,
        stagedModelMismatch: true,
        unacceptedTargetKind: true,
        unacceptedPropAffordanceTarget: true,
        unacceptedSupportTargetKind: true,
        missingEnvironment: true,
        missingSpace: true,
        missingElement: true,
        missingBoundary: true,
        missingOpening: true,
        missingSurface: true,
        crossEnvironmentRelation: true,
        selfSupport: true,
        missingSupportingProp: true,
        missingAffordance: true,
        wrongAffordanceKindForSupport: true,
        wrongAffordanceKindForAttachment: true,
        wrongAffordanceKindForSuspension: true,
        supportingPropInAnotherEnvironment: true,
      }, "identity and relation citation failures are located");
    const separatorPairs: ReadonlyArray<IAutoMoviePropRelationTarget[]> = [
      [
        { kind: "element", environment: "a\0b", element: "c" },
        { kind: "element", environment: "a", element: "b\0c" },
      ],
      [
        { kind: "prop-affordance", prop: "a\0b", affordance: "c" },
        { kind: "prop-affordance", prop: "a", affordance: "b\0c" },
      ],
    ];
    for (const targets of separatorPairs) {
      const prop: IAutoMoviePropSpec = sconce();
      const relations: IAutoMoviePropRelation[] = targets.map(
        (target: IAutoMoviePropRelationTarget): IAutoMoviePropRelation => ({
          kind: "attached",
          target,
        }),
      );
      prop.placement!.relations = relations;
      const distinct: IAutoMovieConstraintValidation = AutoMovieEngineProp.validatePropPlacements(
        {
          props: [prop],
          set: [],
          builtEnvironments: [],
        },
      );
      if (distinct.success) throw new Error("unresolved targets must fail");
      assert.equal(distinct.errors.filter(
          (item: IAutoMovieConstraintViolation): boolean =>
            item.expected.includes("declared twice for the same target"),
        ).length, 0, `${targets[0].kind} distinct fields retain identity`);
      relations.push(relations[0]!);
      const repeated: IAutoMovieConstraintValidation = AutoMovieEngineProp.validatePropPlacements(
        {
          props: [prop],
          set: [],
          builtEnvironments: [],
        },
      );
      if (repeated.success) throw new Error("repeated target must fail");
      assert.deepEqual(repeated.errors
          .filter((item: IAutoMovieConstraintViolation): boolean =>
            item.expected.includes("declared twice for the same target"),
          )
          .map((item: IAutoMovieConstraintViolation): string => item.path), ["$input.props[0].placement.relations[2]"], `${targets[0].kind} exact duplicate is addressed`);
    }
  });
});

describe("AutoMovieEngineProp.propSpace", (): void => {
  /**
   * The pure placement predicates answer the questions the validator asks, so a
   * source-side loop or search reaches the same verdict the builder will.
   *
   * Scenarios:
   *
   * 1. Occupancy comes from a declared footprint when there is one and from the
   *    visible parts otherwise, through the full staged TRS; a prop with no
   *    vertices collapses to its staged origin instead of an empty bound.
   * 2. Clearance volumes transform with the same TRS, and a prop that declares no
   *    placement declares no clearance.
   * 3. Overlap is strict on all six comparisons: a shared face is contact, one axis
   *    of separation on either side is enough to say no.
   * 4. Containment tests every corner, is vacuously true inside a cell-less semantic
   *    partition, and refuses an undeclared space by throwing.
   * 5. Blocked passages name the filled opening and the swept connector, and stay
   *    silent for an open cut, an unmodelled fill, and a degenerate route.
   * 6. Every relation target that carries a frame answers with it and every one that
   *    cannot answers `null`, including each way a citation can dangle.
   * 7. A support states one face however it was written: a patch answers from its
   *    own polygon and height rule, a host's top from the extent it carries
   *    through the host's staged scale and tilt, and a citation that dangles, a
   *    contact with no face, an empty polygon, and a top staged edge-on state
   *    none. The bearing on that face is zero where the prop rests, signed where
   *    it floats or sinks, taken at the highest probe over a ramp, `null` where
   *    the prop does not stand over it on either side, and found from whichever
   *    side can answer when the face is smaller than the footprint, centred under
   *    it or not.
   * 8. Twelve chairs authored as one seeded loop validate and reproduce serialized
   *    records across repeated calls; changing the seed changes the placements
   *    and leaves them valid.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios identify occupancy and clearance transforms, strict overlap, containment, passage and frame resolution, bearing and deterministic repeated placement.
   * @evidence contracts/development/testing.md#behavioral-verification The test calls the individual placement predicates with the room's prepared geometry and compares their results and valid repeated seeded placement. It gives direct contrary controls for unavailable frames, missing faces and disjoint probes.
   * @evidence contracts/development/testing.md#independent-expectations The fixture's own corners and placements determine each bound. A shared face has no positive overlap. The plane or ramp height defines signed bearing, and a cited face absent from the supplied data supplies no measured height. Equal seeds must yield identical serialized records.
   */
  test("the pure placement predicates answer the questions the validator asks, so a source-side loop or search reaches the same verdict the builder will", (): void => {
    const environment: IAutoMovieBuiltEnvironment = propEnvironment();

    assert.ok(Object.values(
        namedFacts([
          [
            "derivedOccupancy",
            (): boolean =>
              boxClose(
                AutoMovieEngineProp.propOccupancyBounds({
                  prop: table(),
                  piece: {
                    node: "table",
                    model: "table",
                    position: { x: 0, y: 0.3, z: 0 },
                  },
                }),
                box(-0.2, 0, -0.1, 0.2, 0.6, 0.1),
              ),
          ],
          [
            "declaredFootprintWins",
            (): boolean =>
              boxClose(
                AutoMovieEngineProp.propOccupancyBounds({
                  prop: {
                    ...table(),
                    placement: {
                      ...table().placement!,
                      footprint: box(-1, 0, -1, 1, 2, 1),
                    },
                  },
                  piece: { ...UNIT, scale: { x: 2, y: 1, z: 0.5 } },
                }),
                box(-2, 0, -0.5, 2, 2, 0.5),
              ),
          ],
          [
            "placementlessOccupancyIsDerived",
            (): boolean =>
              boxClose(
                AutoMovieEngineProp.propOccupancyBounds({
                  prop: sculpture(),
                  piece: {
                    node: "sculpture",
                    model: "sculpture",
                    position: { x: -3, y: 0, z: 0 },
                    rotation: { x: 0, y: Math.SQRT1_2, z: 0, w: Math.SQRT1_2 },
                    scale: { x: 1, y: 2, z: 0.5 },
                  },
                }),
                box(-3, 0, -1.1, -2.5, 2, -0.1),
              ),
          ],
          [
            "verticeslessPropCollapsesToItsOrigin",
            (): boolean =>
              boxClose(
                AutoMovieEngineProp.propOccupancyBounds({
                  prop: {
                    node: "empty",
                    model: { ...createModel(null), id: "empty", parts: [] },
                    articulation: null,
                  },
                  piece: { ...UNIT, position: { x: 1, y: 2, z: 3 } },
                }),
                box(1, 2, 3, 1, 2, 3),
              ),
          ],
          [
            "facingDegDrivesTheSameTransform",
            (): boolean =>
              boxClose(
                AutoMovieEngineProp.propOccupancyBounds({
                  prop: sculpture(),
                  piece: {
                    node: "sculpture",
                    model: "sculpture",
                    position: { x: -3, y: 0, z: 0 },
                    facingDeg: 90,
                    scale: { x: 1, y: 2, z: 0.5 },
                  },
                }),
                box(-3, 0, -1.1, -2.5, 2, -0.1),
              ),
          ],
          [
            "clearanceTransformsWithTheProp",
            (): boolean =>
              AutoMovieEngineProp.propClearanceBounds({
                prop: lamp(),
                piece: { ...UNIT, position: { x: 0, y: 0.9, z: 0 }, scale: 1.2 },
              }).length === 1 &&
              AutoMovieEngineProp.propClearanceBounds({
                prop: lamp(),
                piece: { ...UNIT, position: { x: 0, y: 0.9, z: 0 }, scale: 1.2 },
              }).every(
                (clearance: IAutoMoviePropClearanceBounds): boolean =>
                  clearance.id === "shade-service" &&
                  boxClose(clearance, box(1.2, 0.3, -0.6, 2.4, 1.5, 0.6)),
              ),
          ],
          [
            "placementlessPropDeclaresNoClearance",
            (): boolean =>
              AutoMovieEngineProp.propClearanceBounds({
                prop: sculpture(),
                piece: UNIT,
              }).length === 0,
          ],
          [
            "overlapIsTrueWhenVolumesIntersect",
            (): boolean =>
              AutoMovieEngineProp.propBoundsOverlap(
                box(0, 0, 0, 1, 1, 1),
                box(0.5, 0.5, 0.5, 2, 2, 2),
              ),
          ],
          [
            "eachAxisSeparatesOnEitherSide",
            (): boolean =>
              [
                box(1, 0, 0, 2, 1, 1),
                box(-2, 0, 0, -1, 1, 1),
                box(0, 1, 0, 1, 2, 1),
                box(0, -2, 0, 1, -1, 1),
                box(0, 0, 1, 1, 1, 2),
                box(0, 0, -2, 1, 1, -1),
              ].every(
                (other: IAutoMoviePropBox): boolean =>
                  AutoMovieEngineProp.propBoundsOverlap(
                    box(0, 0, 0, 1, 1, 1),
                    other,
                  ) === false,
              ),
          ],
          [
            "containedBoundsAreInside",
            (): boolean =>
              AutoMovieEngineProp.propSpaceContainsBounds({
                environment,
                space: "room",
                bounds: box(-1, 0, -1, 1, 1, 1),
              }),
          ],
          [
            "oneCornerOutsideIsOutside",
            (): boolean =>
              AutoMovieEngineProp.propSpaceContainsBounds({
                environment,
                space: "room",
                bounds: box(-1, 0, -1, 6, 1, 1),
              }) === false,
          ],
          [
            "cellLessPartitionExcludesNothing",
            (): boolean =>
              AutoMovieEngineProp.propSpaceContainsBounds({
                environment,
                space: "annex",
                bounds: box(900, 900, 900, 901, 901, 901),
              }),
          ],
          [
            "undeclaredSpaceThrows",
            (): boolean =>
              throwsError(
                (): boolean =>
                  AutoMovieEngineProp.propSpaceContainsBounds({
                    environment,
                    space: "missing",
                    bounds: box(0, 0, 0, 1, 1, 1),
                  }),
                'no logical space "missing"',
              ),
          ],
        ]),
      ).every((fact: boolean): boolean => fact), "occupancy, clearance, overlap and containment agree with hand math");

    assertFilmPropPassagesAndAnchors({
      environment,
      box,
      UNIT,
      tableTop,
      bearing,
      tipped,
      patch,
    });

    assertFilmPropSupportFaces({
      environment,
      box,
      UNIT,
      tableTop,
      bearing,
      tipped,
      patch,
    });

    const first: IFilmChairRing = chairRing({ count: 12, seed: 7 });
    const again: IFilmChairRing = chairRing({ count: 12, seed: 7 });
    const reseeded: IFilmChairRing = chairRing({ count: 12, seed: 11 });
    assert.deepEqual(namedFacts([
        [
          "theRingValidates",
          (): boolean =>
            AutoMovieEngineProp.validatePropPlacements({
              props: first.specs,
              set: first.set,
              builtEnvironments: [environment],
            }).success,
        ],
        [
          "sameSeedSameBytes",
          (): boolean => JSON.stringify(first.set) === JSON.stringify(again.set),
        ],
        [
          "anotherSeedMovesTheRing",
          (): boolean =>
            JSON.stringify(first.set) !== JSON.stringify(reseeded.set),
        ],
        [
          "theReseededRingAlsoValidates",
          (): boolean =>
            AutoMovieEngineProp.validatePropPlacements({
              props: reseeded.specs,
              set: reseeded.set,
              builtEnvironments: [environment],
            }).success,
        ],
        [
          "sameSeedSameSpecs",
          (): boolean =>
            JSON.stringify(first.specs) === JSON.stringify(again.specs),
        ],
      ]), {
        theRingValidates: true,
        sameSeedSameBytes: true,
        anotherSeedMovesTheRing: true,
        theReseededRingAlsoValidates: true,
        sameSeedSameSpecs: true,
      }, "a seeded loop of twelve chairs validates and reproduces");
  });
});

describe("AutoMovieEngineProp.validatePropPlacements", (): void => {
  const CHAIR: number = 0;

  const LAMP: number = 1;

  const STOOL: number = 2;

  /**
   * The imported chair, standing in the room on the floor and keeping the room it
   * needs to be pulled out.
   *
   * Its proxy is the registered 0.5 x 0.9 x 0.5 collision box, so its world
   * occupancy at the staged height below runs from `y = 0` to `y = 0.9`, resting
   * exactly on the floor patch, and its seat face stands at `y = 0.9` over the
   * plan square `[0.8, 1.2]` on both axes.
   */
  function chair(): IAutoMoviePropSpec {
    return {
      ...createImportedPropSpec(),
      placement: {
        relations: [
          inSpace("room"),
          {
            kind: "on-support",
            target: { kind: "surface", environment: "house", surface: "floor" },
          },
        ],
        footprint: null,
        clearance: [
          {
            id: "pull-out",
            min: { x: -0.25, y: -0.45, z: 0.25 },
            max: { x: 0.25, y: 0.45, z: 0.85 },
          },
        ],
      },
    };
  }

  /** A generated lamp resting on the imported chair's own seat face. */
  function lamp(): IAutoMoviePropSpec {
    return {
      node: "lamp",
      model: { ...createModel(null), id: "lamp" },
      articulation: null,
      placement: {
        relations: [
          inSpace("room"),
          {
            kind: "on-support",
            target: {
              kind: "prop-affordance",
              prop: "chair",
              affordance: "seat",
            },
          },
        ],
        footprint: null,
        clearance: [],
      },
    };
  }

  /** A generated stool standing clear of both, the movable third body. */
  function stool(): IAutoMoviePropSpec {
    return {
      node: "stool",
      model: { ...createModel(null), id: "stool" },
      articulation: null,
      placement: {
        relations: [
          inSpace("room"),
          {
            kind: "on-support",
            target: { kind: "surface", environment: "house", surface: "floor" },
          },
        ],
        footprint: null,
        clearance: [],
      },
    };
  }

  /**
   * Construct the original fresh imported/generated placement registry in slot
   * order.
   */
  function registry(): IAutoMoviePropSpec[] {
    return [chair(), lamp(), stool()];
  }

  /** Construct the original placements aligned with the three registry slots. */
  function set(): IAutoMovieStageSetPiece[] {
    return [
      { node: "chair", model: "chair", position: { x: 1, y: 0.45, z: 1 } },
      {
        node: "lamp",
        model: "lamp",
        // Half of the 0.5-scaled 0.6 m box above the seat face at y = 0.9: the lamp
        // bears on the imported chair rather than hovering near it.
        position: { x: 1, y: 1.05, z: 1 },
        scale: 0.5,
      },
      { node: "stool", model: "stool", position: { x: -2, y: 0.3, z: -2 } },
    ];
  }

  /**
   * Run the actual placement validator on caller inputs or the original fresh
   * defaults.
   */
  function validate(
    props: IAutoMoviePropSpec[] = registry(),
    pieces: IAutoMovieStageSetPiece[] = set(),
    environments: IAutoMovieBuiltEnvironment[] = [propEnvironment()],
  ): IAutoMovieConstraintValidation {
    return AutoMovieEngineProp.validatePropPlacements({
      props,
      set: pieces,
      builtEnvironments: environments,
    });
  }

  /** A mutated room must fail at `path` with `message`, on a fresh arrangement. */
  function violated(
    mutate: (
      props: IAutoMoviePropSpec[],
      pieces: IAutoMovieStageSetPiece[],
      environments: IAutoMovieBuiltEnvironment[],
    ) => void,
    path: string,
    message: string,
  ): boolean {
    const props: IAutoMoviePropSpec[] = registry();
    const pieces: IAutoMovieStageSetPiece[] = set();
    const environments: IAutoMovieBuiltEnvironment[] = [propEnvironment()];
    mutate(props, pieces, environments);
    const result: IAutoMovieConstraintValidation = validate(props, pieces, environments);
    return (
      result.success === false &&
      result.errors.some(
        (item: IAutoMovieConstraintViolation): boolean =>
          item.path === path && item.expected.includes(message),
      )
    );
  }

  /**
   * A prop drawing a registered external appearance is judged by every placement
   * rule a generated one is, as the subject of a claim and as the host of one.
   *
   * The whole point of admitting the reference is that nothing the prop means
   * travels out with the pixels, so this pins the measurable half of that claim:
   * the chair is contained, borne, cleared, and held out of passages through its
   * deterministic proxy, and other props rest on the seat face its own spec
   * declares.
   *
   * Scenarios:
   *
   * 1. The imported chair, the lamp standing on its seat, and the stool beside them
   *    resolve: an external appearance forges and stages like any other prop.
   * 2. As a subject it is refused where a generated prop would be: floating off the
   *    floor it names, sinking into it, leaving the logical space it occupies,
   *    and standing in the doorway.
   * 3. Its keep-out volume is its own: the stool pushed into the chair's pull-out
   *    clearance is refused, and the stool pushed into the chair itself is
   *    refused as occupancy with no declared contact.
   * 4. As a host it bears: the lamp floats above and sinks into the seat face the
   *    imported chair declares, and stands off it when moved away.
   * 5. A chair whose sealed closure is broken does not forge, and is therefore not
   *    also measured: the forge violation is reported at the prop's own path and
   *    the geometric refusal it would otherwise have earned is not.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios identify successful chair support, its own placement and keep-out failures, its role as support host and the effect of failed forging on downstream geometry.
   * @evidence contracts/development/testing.md#behavioral-verification The test validates a prepared imported chair, lamp and stool and changes one pose or sealed closure at a time. It compares the measured proxy paths and confirms that a failed forge supplies no geometry to measure.
   * @evidence contracts/development/testing.md#independent-expectations The chair's authored deterministic proxy, seat face and keep-out region set independent floor and support bounds. Moving a prop above, below or off a face changes its direction of fault. Closing over the wrong bytes denies the chair's model before a physical result exists.
   */
  test("a prop drawing a registered external appearance is judged by every placement rule a generated one is, as the subject of a claim and as the host of one", (): void => {
    assert.equal(validate().success, true, "the imported chair resolves with the room it stands in");

    assert.deepEqual(namedFacts([
        [
          "floatsAboveTheFloorItNames",
          (): boolean =>
            violated(
              (
                _props: IAutoMoviePropSpec[],
                pieces: IAutoMovieStageSetPiece[],
              ): number => (pieces[CHAIR]!.position.y = 0.95),
              "$input.props[0].placement.relations[1].target.surface",
              'floats above support surface "floor"',
            ),
        ],
        [
          "sinksIntoTheFloorItNames",
          (): boolean =>
            violated(
              (
                _props: IAutoMoviePropSpec[],
                pieces: IAutoMovieStageSetPiece[],
              ): number => (pieces[CHAIR]!.position.y = 0.4),
              "$input.props[0].placement.relations[1].target.surface",
              'sinks into support surface "floor"',
            ),
        ],
        [
          "leavesTheSpaceItOccupies",
          (): boolean =>
            violated(
              (
                _props: IAutoMoviePropSpec[],
                pieces: IAutoMovieStageSetPiece[],
              ): { x: number; y: number; z: number } =>
                (pieces[CHAIR]!.position = { x: 12, y: 0.45, z: 0 }),
              "$input.props[0].placement.relations[0].target.space",
              'leaves logical space "room"',
            ),
        ],
        [
          "standsInTheDoorway",
          (): boolean =>
            violated(
              (
                _props: IAutoMoviePropSpec[],
                pieces: IAutoMovieStageSetPiece[],
              ): { x: number; y: number; z: number } =>
                (pieces[CHAIR]!.position = { x: 4, y: 0.45, z: 0 }),
              "$input.props[0].placement",
              'blocks opening "doorway"',
            ),
        ],
        [
          "itsClearanceIsRefusedLikeAnyOther",
          (): boolean =>
            violated(
              (
                _props: IAutoMoviePropSpec[],
                pieces: IAutoMovieStageSetPiece[],
              ): { x: number; y: number; z: number } =>
                (pieces[STOOL]!.position = { x: 1, y: 0.3, z: 1.5 }),
              "$input.props[0].placement.clearance[0]",
              'clearance "pull-out" intersects staged prop "stool"',
            ),
        ],
        [
          "itsOccupancyIsRefusedLikeAnyOther",
          (): boolean =>
            violated(
              (
                _props: IAutoMoviePropSpec[],
                pieces: IAutoMovieStageSetPiece[],
              ): { x: number; y: number; z: number } =>
                (pieces[STOOL]!.position = { x: 1, y: 0.3, z: 1 }),
              "$input.props[2].placement.footprint",
              'overlaps prop "chair", which declares no contact with it',
            ),
        ],
        [
          "hostsALampThatFloatsAboveItsSeat",
          (): boolean =>
            violated(
              (
                _props: IAutoMoviePropSpec[],
                pieces: IAutoMovieStageSetPiece[],
              ): number => (pieces[LAMP]!.position.y = 1.1),
              "$input.props[1].placement.relations[1].target.affordance",
              'floats above prop "chair" affordance "seat"',
            ),
        ],
        [
          "hostsALampThatSinksIntoItsSeat",
          (): boolean =>
            violated(
              (
                _props: IAutoMoviePropSpec[],
                pieces: IAutoMovieStageSetPiece[],
              ): number => (pieces[LAMP]!.position.y = 1),
              "$input.props[1].placement.relations[1].target.affordance",
              'sinks into prop "chair" affordance "seat"',
            ),
        ],
        [
          "hostsALampThatStandsOffItsSeat",
          (): boolean =>
            violated(
              (
                _props: IAutoMoviePropSpec[],
                pieces: IAutoMovieStageSetPiece[],
              ): { x: number; y: number; z: number } =>
                (pieces[LAMP]!.position = { x: 3, y: 1.05, z: 1 }),
              "$input.props[1].placement.relations[1].target.affordance",
              'does not stand over prop "chair" affordance "seat"',
            ),
        ],
        [
          "anUnforgedAppearanceIsNotAlsoMismeasured",
          (): boolean => {
            const props: IAutoMoviePropSpec[] = registry();
            const pieces: IAutoMovieStageSetPiece[] = set();
            const environments: IAutoMovieBuiltEnvironment[] = [
              propEnvironment(),
            ];
            props[CHAIR]!.model.imported!.lod[0]!.digest = "sha256:not-a-digest";
            pieces[CHAIR]!.position.y = 0.95;
            const result: IAutoMovieConstraintValidation = validate(
              props,
              pieces,
              environments,
            );
            return (
              result.success === false &&
              result.errors.some(
                (item: IAutoMovieConstraintViolation): boolean =>
                  item.path === "$input.props[0].model.imported.lod[0].digest",
              ) &&
              result.errors.every(
                (item: IAutoMovieConstraintViolation): boolean =>
                  !item.expected.includes("floats above support surface"),
              )
            );
          },
        ],
      ]), {
        floatsAboveTheFloorItNames: true,
        sinksIntoTheFloorItNames: true,
        leavesTheSpaceItOccupies: true,
        standsInTheDoorway: true,
        itsClearanceIsRefusedLikeAnyOther: true,
        itsOccupancyIsRefusedLikeAnyOther: true,
        hostsALampThatFloatsAboveItsSeat: true,
        hostsALampThatSinksIntoItsSeat: true,
        hostsALampThatStandsOffItsSeat: true,
        anUnforgedAppearanceIsNotAlsoMismeasured: true,
      }, "an imported prop is judged as subject, as neighbour, and as host");
  });
});

describe("AutoMovieEngineProp.propBlockedPassages", (): void => {
  /** Construct the literal metre probe spanning y = 0.4 through 1.4. */
  function box(
    minX: number,
    minZ: number,
    maxX: number,
    maxZ: number,
  ): IAutoMoviePropBox {
    return {
      min: { x: minX, y: 0.4, z: minZ },
      max: { x: maxX, y: 1.4, z: maxZ },
    };
  }

  /**
   * Three corridors whose usable section is stated three different ways.
   *
   * `taper` narrows station by station across two route segments, `bulge` widens
   * in the middle of a single segment, and `unstated` declares no section at all.
   * The spaces carry no cells because nothing here asks about containment: what
   * is under test is the volume a connector sweeps, and that comes from the route
   * and the section alone.
   */
  function corridors(): IAutoMovieBuiltEnvironment {
    return {
      version: 1,
      id: "wing",
      units: "meter",
      buildings: [{ id: "unit", element: "root", space: "whole" }],
      models: [],
      modelReferences: [],
      elements: [
        {
          id: "root",
          kind: "building",
          parent: null,
          transform: {
            translation: { x: 0, y: 0, z: 0 },
            rotation: { x: 0, y: 0, z: 0, w: 1 },
            scale: { x: 1, y: 1, z: 1 },
          },
          model: null,
          space: "whole",
        },
      ],
      spaces: [
        { id: "whole", kind: "building", parent: null, cells: [] },
        { id: "west", kind: "hall", parent: "whole", cells: [] },
        { id: "east", kind: "hall", parent: "whole", cells: [] },
      ],
      boundaries: [],
      openings: [],
      connectors: [
        {
          id: "taper",
          kind: "passage",
          from: "west",
          to: "east",
          bidirectional: true,
          route: [
            { x: 0, y: 0, z: 0 },
            { x: 10, y: 0, z: 0 },
            { x: 20, y: 0, z: 0 },
          ],
          sections: [
            { at: 0, width: 4, clearHeight: 2 },
            { at: 0.5, width: 2, clearHeight: 2 },
            { at: 1, width: 1, clearHeight: 2 },
          ],
          elements: [],
        },
        {
          id: "bulge",
          kind: "passage",
          from: "west",
          to: "east",
          bidirectional: true,
          route: [
            { x: 0, y: 0, z: 10 },
            { x: 20, y: 0, z: 10 },
          ],
          sections: [
            { at: 0, width: 1, clearHeight: 2 },
            { at: 0.5, width: 4, clearHeight: 2 },
            { at: 1, width: 1, clearHeight: 2 },
          ],
          elements: [],
        },
        {
          id: "unstated",
          kind: "passage",
          from: "west",
          to: "east",
          bidirectional: true,
          route: [
            { x: 0, y: 0, z: 20 },
            { x: 10, y: 0, z: 20 },
          ],
          elements: [],
        },
      ],
      surfaces: [],
      walkable: [],
    };
  }

  /** The ids a probe volume is reported to block, in report order. */
  function blocked(bounds: IAutoMoviePropBox): string[] {
    return AutoMovieEngineProp.propBlockedPassages({
      environment: corridors(),
      bounds,
    }).map((blockage: IAutoMoviePassageBlockage): string => blockage.id);
  }

  /**
   * A prop blocks the corridor that is actually there, at the width the corridor
   * actually has where the prop stands. A varying section made "the usable width"
   * a function of position rather than one number, and this pins that the swept
   * volume follows it: the same probe blocks the wide end of a tapering corridor
   * and clears its narrow end. It also pins the refusal to guess: a connector
   * whose section nobody declared sweeps nothing, because an unstated width is
   * not a width of zero and the missing declaration is reported by validation,
   * where it can be fixed.
   *
   * Scenarios:
   *
   * 1. A probe 1.5 m off the centre line blocks the 4 m-wide first segment of a
   *    tapering corridor.
   * 2. The same offset clears that corridor's 2 m-wide second segment, so the
   *    section is read where the segment is rather than once for the whole
   *    route.
   * 3. A station interior to a single segment still widens it: a corridor that
   *    bulges only in the middle blocks a probe its end sections would clear, and
   *    still clears a probe beyond its widest station.
   * 4. A connector declaring no section at all reports nothing, while the same probe
   *    against the same route blocks it the moment a section is stated, and
   *    validation refuses the undeclared record at the field that is missing.
   * 5. A probe clear of every corridor blocks nothing.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios identify taper, interior width station, undeclared section and a fully clear control, including the owning validation field.
   * @evidence contracts/development/testing.md#behavioral-verification The test passes authored corridor descriptions and prepared bounds to propBlockedPassages and observes returned connector IDs. A separate environment validation call checks the missing section address.
   * @evidence contracts/development/testing.md#independent-expectations At 1.5 metres from the center, the probe overlaps a four-metre width and clears a two-metre width. An independent interior station can widen a segment without changing either end width. A wholly unspecified section supplies no sweep width to intersect.
   */
  test("sweeps the corridor at the section stated where the prop stands", (): void => {
    // Segment one spans at [0, 0.5], whose widest station is 4 m, so its sweep
    // reaches 2 m either side of the centre line.
    assert.ok(
      blocked(box(4, 1.4, 5, 1.6)).includes("taper"),
      "the wide end is blocked",
    );
    // Segment two spans at [0.5, 1], whose widest station is 2 m, so the same
    // 1.5 m offset is outside it.
    assert.ok(
      !blocked(box(14, 1.4, 15, 1.6)).includes("taper"),
      "the narrow end is cleared",
    );
    // The bulge is interior to the only segment, so it must still be sampled:
    // at 1.4 m off the centre line the two end sections alone (1 m wide, so
    // 0.5 m either side) would have cleared this probe.
    assert.ok(
      blocked(box(9, 11.4, 11, 11.6)).includes("bulge"),
      "an interior station counts",
    );
    assert.ok(
      !blocked(box(9, 12.4, 11, 12.6)).includes("bulge"),
      "beyond the widest station is clear",
    );
    assert.ok(
      !blocked(box(0, 19.5, 10, 20.5)).includes("unstated"),
      "an unstated section sweeps nothing",
    );
    // Without this twin the fact above would hold just as well if the probe had
    // been nowhere near the route, or if nothing were ever reported. The probe
    // is on the route; only the missing declaration silences it.
    const stated: IAutoMovieBuiltEnvironment = corridors();
    stated.connectors[2]!.width = 2;
    stated.connectors[2]!.clearHeight = 2;
    assert.ok(
      AutoMovieEngineProp.propBlockedPassages({
        environment: stated,
        bounds: box(0, 19.5, 10, 20.5),
      }).some(
        (blockage: IAutoMoviePassageBlockage): boolean =>
          blockage.id === "unstated",
      ),
      "the same probe blocks once the section is stated",
    );
    assert.equal(
      blocked(box(50, 50, 51, 51)).length,
      0,
      "a probe clear of everything blocks nothing",
    );

    const validation: IAutoMovieConstraintValidation =
      AutoMovieEngineArchitecture.validateBuiltEnvironment({
        environment: corridors(),
      });
    assert.deepEqual(
      validation.success === true
        ? []
        : validation.errors.map(
            (violation: IAutoMovieConstraintViolation): string =>
              violation.path,
          ),
      ["$input.connectors[2].width"],
      "the undeclared section is refused by validation, not guessed at here",
    );
  });
});
