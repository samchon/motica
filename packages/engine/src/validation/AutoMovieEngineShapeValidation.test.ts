import assert from "node:assert/strict";
import { nclose } from "@automovie/config";
import type { AutoMovieHumanoidBone, IAutoMovieCapsuleProxy, IAutoMovieConstraintViolation, IAutoMovieKeyframe, IAutoMovieMesh, IAutoMovieSkeleton, IAutoMovieTransform, IAutoMovieConstraintValidation } from "@automovie/interface";
import { describe, test } from "vitest";
import { hasViolation } from "../internal/test/archetypes/hasViolation";
import { validationHasNoWarnings } from "../internal/test/archetypes/validationHasNoWarnings";
import { validationHasWarning } from "../internal/test/archetypes/validationHasWarning";
import { makeMotion } from "../internal/test/engine/makeMotion";
import { AutoMovieEngineViolationCollector } from "../internal/validation-diagnostics/AutoMovieEngineViolationCollector";
import { AutoMovieEngineShapeValidation } from "./AutoMovieEngineShapeValidation";

describe("AutoMovieEngineShapeValidation.validateMesh", (): void => {
  /**
   * `validateMesh` admits buffer layout and cardinality, vertex references and
   * vertex colours of a mesh, reporting each fault at its buffer path.
   *
   * Base mesh: one triangle, positions (0,0,0), (1,0,0), (0,1,0), indices 0, 1,
   * 2.
   *
   * Scenarios:
   *
   * 1. The base mesh reports nothing.
   * 2. A position buffer of four numbers reports `m.positions`.
   * 3. An empty position buffer reports `m.positions` (a mesh needs a vertex).
   * 4. Four uv numbers for three vertices report `m.uvs`.
   * 5. An index 3 for three vertices reports `m.indices[2]`.
   * 6. A colour component of 2 reports `m.colors[0]`.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Covers mesh buffer layout, UV arity, index bounds and color-channel findings.
   * @evidence contracts/development/testing.md#behavioral-verification Calls validateMesh on one typed triangle and isolated changes to positions, UVs, indices and colors.
   * @evidence contracts/development/testing.md#independent-expectations Three XYZ vertices use nine position scalars and six UV scalars. Vertex index three is out of bounds, an empty mesh has no vertex, and color value two exceeds the admitted range.
   */
  test("validateMesh admits buffer layout and cardinality, vertex references and vertex colours of a mesh, reporting each fault at its buffer path", (): void => {
    function base(): IAutoMovieMesh {
      return {
        positions: [0, 0, 0, 1, 0, 0, 0, 1, 0],
        normals: null,
        uvs: null,
        indices: [0, 1, 2],
        skin: null,
      };
    }
    function paths(mesh: IAutoMovieMesh): string[] {
      const collector: AutoMovieEngineViolationCollector =
        new AutoMovieEngineViolationCollector();
      AutoMovieEngineShapeValidation.validateMesh(
        mesh,
        "m",
        new Set<string>(),
        collector,
      );
      return collector.items.map((row: { path: string }): string => row.path);
    }
    assert.deepEqual(paths(base()), [], "base");
    assert.ok(paths({ ...base(), positions: [0, 0, 0, 1], indices: null }).includes(
        "m.positions",
      ), "positions arity");
    assert.deepEqual(paths({ ...base(), positions: [], indices: null }), ["m.positions"], "empty");
    assert.deepEqual(paths({ ...base(), uvs: [0, 0, 1, 0] }), [
      "m.uvs",
    ], "uvs");
    assert.deepEqual(paths({ ...base(), indices: [0, 1, 3] }), [
      "m.indices[2]",
    ], "index");
    assert.deepEqual(paths({ ...base(), colors: [2, 0, 0, 0, 0, 0, 0, 0, 0] }), ["m.colors[0]"], "colour");
  });
});

describe("AutoMovieEngineShapeValidation.validateCapsule", (): void => {
  /**
   * `validateCapsule` admits a collision capsule whose two distinct endpoints are
   * bones of the skeleton reachable from a root, with a positive radius, and
   * reports every failure at its own path.
   *
   * Skeleton {hips, spine, leftFoot}, of which only hips and spine are reachable.
   *
   * Scenarios:
   *
   * 1. Hips → spine, radius 0.1, is valid with no finding.
   * 2. Hips → leftFoot names a declared but unreachable bone at `to`.
   * 3. Hips → head names a bone the skeleton lacks at `to`.
   * 4. Hips → hips with radius 0 is refused at the capsule and at its radius.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Covers resident and reachable endpoint rules, distinct endpoints and the positive-radius boundary.
   * @evidence contracts/development/testing.md#behavioral-verification Calls validateCapsule on explicit endpoint pairs with a separately defined declared and reachable set.
   * @evidence contracts/development/testing.md#independent-expectations The fixture admits only hips and spine as reachable; leftFoot exists but is disconnected and head is absent. A self-pair and zero radius violate two independent conditions.
   */
  test("validateCapsule admits a collision capsule whose two distinct endpoints are bones of the skeleton reachable from a root, with a positive radius, and reports every failure at its own path", (): void => {
    const skeleton: ReadonlySet<AutoMovieHumanoidBone> = new Set([
      "hips",
      "spine",
      "leftFoot",
    ]);
    const reachable: readonly AutoMovieHumanoidBone[] = ["hips", "spine"];
    function judge(capsule: IAutoMovieCapsuleProxy): {
      valid: boolean;
      findings: string[][];
    } {
      const collector: AutoMovieEngineViolationCollector =
        new AutoMovieEngineViolationCollector();
      const valid: boolean = AutoMovieEngineShapeValidation.validateCapsule(
        capsule,
        "$c",
        skeleton,
        reachable,
        collector,
      );
      return {
        valid,
        findings: collector.items.map(
          (item: IAutoMovieConstraintViolation): string[] => [
            item.kind,
            item.path,
          ],
        ),
      };
    }
    assert.deepEqual([
        judge({ from: "hips", to: "spine", radius: 0.1 }),
        judge({ from: "hips", to: "leftFoot", radius: 0.1 }),
        judge({ from: "hips", to: "head", radius: 0.1 }),
        judge({ from: "hips", to: "hips", radius: 0 }),
      ], [
        { valid: true, findings: [] },
        { valid: false, findings: [["type", "$c.to"]] },
        { valid: false, findings: [["type", "$c.to"]] },
        {
          valid: false,
          findings: [
            ["type", "$c"],
            ["range", "$c.radius"],
          ],
        },
      ], "each capsule's verdict");
  });
});

describe("AutoMovieEngineShapeValidation.validateSelfIntersection", (): void => {
  /**
   * `validateSelfIntersection` warns where two declared capsules' centrelines,
   * measured as bounded segments, come closer than the sum of their radii.
   *
   * Fixture: from the hips at the origin, a left capsule from (-1,0,0) to (1,0,0)
   * and a right one from (0,0,-1) to (0,0,1), radius 0.1 each, still over 1 s at
   * 1 Hz. The segments cross at the origin (distance 0) although every endpoint
   * is 1 m from the other segment.
   *
   * Scenarios:
   *
   * 1. The crossing warns (physics) at `$input.pairs[0].samples[0].distance` with
   *    overshoot 0.2, the radius sum, while succeeding; `physicsIntent` silences
   *    it.
   * 2. The right capsule moved to z in [2, 3], same direction, is clear.
   * 3. A collapsed capsule (two bones at one point) through the other segment warns
   *    too.
   * 4. Sample rate 0 fails with a range finding at `.sampleRate`.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Covers centreline crossing, separation and a collapsed capsule, including intent and rate variants.
   * @evidence contracts/development/testing.md#behavioral-verification Calls validateSelfIntersection on a typed static clip and authored capsule pairs under several sampling or intent choices.
   * @evidence contracts/development/testing.md#independent-expectations The perpendicular segments cross at zero distance, so their 0.1-metre radii sum to overshoot 0.2. The shifted segment cannot cross, and a point on the other segment retains zero centreline distance.
   */
  test("validateSelfIntersection warns where two declared capsules' centrelines, measured as bounded segments, come closer than the sum of their radii", (): void => {
    function at(x: number, y: number, z: number): IAutoMovieTransform {
      return {
        translation: { x, y, z },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
        scale: { x: 1, y: 1, z: 1 },
      };
    }
    function skeleton(
      id: string,
      a: [number, number, number],
      b: [number, number, number],
      c: [number, number, number],
      d: [number, number, number],
    ): IAutoMovieSkeleton {
      return {
        id,
        bones: [
          { bone: "hips", parent: null, rest: at(0, 0, 0), constraint: null },
          {
            bone: "leftUpperArm",
            parent: "hips",
            rest: at(...a),
            constraint: null,
          },
          {
            bone: "leftLowerArm",
            parent: "hips",
            rest: at(...b),
            constraint: null,
          },
          {
            bone: "rightUpperArm",
            parent: "hips",
            rest: at(...c),
            constraint: null,
          },
          {
            bone: "rightLowerArm",
            parent: "hips",
            rest: at(...d),
            constraint: null,
          },
        ],
      };
    }
    function check(
      target: IAutoMovieSkeleton,
      extra: { sampleRate?: number; physicsIntent?: string } = {},
    ): IAutoMovieConstraintValidation {
      function key(time: number): IAutoMovieKeyframe {
        return {
          time,
          pose: { skeleton: target.id, root: at(0, 0, 0), joints: [] },
          expression: null,
          easing: "linear",
          bezier: null,
        };
      }
      return AutoMovieEngineShapeValidation.validateSelfIntersection({
        motion: makeMotion([key(0), key(1)], 1),
        skeleton: target,
        pairs: [
          {
            first: { from: "leftUpperArm", to: "leftLowerArm", radius: 0.1 },
            second: { from: "rightUpperArm", to: "rightLowerArm", radius: 0.1 },
          },
        ],
        sampleRate: 1,
        ...extra,
      });
    }
    const cross: IAutoMovieSkeleton = skeleton(
      "cross",
      [-1, 0, 0],
      [1, 0, 0],
      [0, 0, -1],
      [0, 0, 1],
    );

    // 1.
    const crossing: IAutoMovieConstraintValidation = check(cross);
    assert.ok(validationHasWarning(
        "crossing",
        crossing,
        "physics",
        "$input.pairs[0].samples[0].distance",
      ), "crossing warns");
    const fired: IAutoMovieConstraintViolation | undefined =
      crossing.success === true
        ? (crossing.warnings ?? []).find(
            (v: IAutoMovieConstraintViolation): boolean =>
              v.path.includes("samples[0]"),
          )
        : undefined;
    assert.ok(fired !== undefined &&
        fired.kind === "physics" &&
        nclose(fired.overshoot ?? -1, 0.2), "overshoot 0.2");
    assert.ok(validationHasNoWarnings(
        "intent",
        check(cross, { physicsIntent: "contact" }),
      ), "intent");

    // 2.
    assert.ok(validationHasNoWarnings(
        "off span",
        check(skeleton("clear", [-1, 0, 0], [1, 0, 0], [0, 0, 2], [0, 0, 3])),
      ), "off span");

    // 3.
    assert.ok(validationHasWarning(
        "collapsed",
        check(skeleton("collapsed", [0, 0, 0], [0, 0, 0], [0, 0, -1], [0, 0, 1])),
        "physics",
        "$input.pairs[0].samples[0].distance",
      ), "collapsed");

    // 4.
    for (const rate of [0, Infinity, -Infinity]) {
      const invalid: IAutoMovieConstraintValidation = check(cross, { sampleRate: rate });
      assert.ok(invalid.success === false &&
          hasViolation(invalid, "range", ".sampleRate"), "an unusable rate reports one structured violation");
    }
  });
});
