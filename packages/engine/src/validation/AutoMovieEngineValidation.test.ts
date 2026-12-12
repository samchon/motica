import assert from "node:assert/strict";
import type { IAutoMovieBone, IAutoMovieColor, IAutoMovieConstraintViolation, IAutoMoviePose, IAutoMovieQuaternion, IAutoMovieSkeleton, IAutoMovieTransform, IAutoMovieConstraintValidation, IAutoMovieVector3 } from "@automovie/interface";
import { describe, test } from "vitest";
import { createSkeleton } from "../internal/test/archetypes/createSkeleton";
import { hasViolation } from "../internal/test/archetypes/hasViolation";
import { createValidPose } from "../internal/test/engine/createValidPose";
import { joint } from "../internal/test/engine/joint";
import { makeExpression } from "../internal/test/engine/makeExpression";
import { makePose } from "../internal/test/engine/makePose";
import { AutoMovieEngineViolationCollector } from "../internal/validation-diagnostics/AutoMovieEngineViolationCollector";
import { collectDeclaredIds } from "../internal/validation-shared/collectDeclaredIds";
import { AutoMovieEngineValidation } from "./AutoMovieEngineValidation";

describe("AutoMovieEngineValidation.validateDeclaredReferences", (): void => {
  /**
   * `collectDeclaredIds` gathers the declared ids and reports each repeat at the
   * record that repeats it; `validateDeclaredReferences` reports each reference
   * that resolves to no declared id and each repeated reference, at its index.
   * The two are the declare-then-refer pair every built record uses.
   *
   * Scenarios:
   *
   * 1. Records `a, b, a` declare {a, b} and report the second `a` at `[2].id`.
   * 2. References `a, x, a` against {a, b} report `x` unresolved at `[1]` and the
   *    second `a` duplicated at `[2]`.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Covers collecting declared identities and locating repeated or unresolved references.
   * @evidence contracts/development/testing.md#behavioral-verification Calls the declaration collector and validateDeclaredReferences on fixed identifier arrays and compares exact findings.
   * @evidence contracts/development/testing.md#independent-expectations In a, b, a only the last a repeats. In a, x, a, x is absent from the declared set and the last a is duplicated. The expected indices follow those input positions.
   */
  test("collectDeclaredIds gathers the declared ids and reports each repeat at the record that repeats it; validateDeclaredReferences reports each reference that resolves to no declared id and each repeated reference, at its index", (): void => {
    function read(collector: AutoMovieEngineViolationCollector): string[][] {
      return collector.items.map(
        (item: IAutoMovieConstraintViolation): string[] => [
          item.path,
          item.expected,
        ],
      );
    }
    const declared: AutoMovieEngineViolationCollector =
      new AutoMovieEngineViolationCollector();
    const ids: Set<string> = collectDeclaredIds(
      [{ id: "a" }, { id: "b" }, { id: "a" }],
      "$input.rooms",
      "room",
      declared,
    );
    assert.deepEqual({ ids: [...ids], findings: read(declared) }, {
        ids: ["a", "b"],
        findings: [["$input.rooms[2].id", 'room id "a" must be unique']],
      }, "declared ids and the repeat");
    const referred: AutoMovieEngineViolationCollector =
      new AutoMovieEngineViolationCollector();
    AutoMovieEngineValidation.validateDeclaredReferences(
      ["a", "x", "a"],
      ids,
      "$input.links",
      "room",
      referred,
    );
    assert.deepEqual(read(referred), [
      ["$input.links[1]", 'room "x" does not resolve'],
      ["$input.links[2]", 'room "a" is duplicated'],
    ], "unresolved and repeated references");
  });
});

describe("AutoMovieEngineValidation.validateExpressionResult", (): void => {
  /**
   * `validateExpressionResult` admits a supported preset with unique channels
   * whose intensity and weights lie in [0, 1].
   *
   * Scenarios:
   *
   * 1. Happy at 0.8 with one jawOpen row at 0.3 succeeds.
   * 2. Happy at intensity 2 fails with a range finding on `.intensity`.
   * 3. JawOpen at weight 1.5 fails with a range finding on `.weight`.
   * 4. Two jawOpen rows (0.3 and 0.6) fail with a type finding on `.channel`, though
   *    both weights are valid.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Covers one admitted expression and independent intensity, weight and duplicate-channel findings.
   * @evidence contracts/development/testing.md#behavioral-verification Calls validateExpressionResult with a supported preset and typed blendshape rows, mutating each tested condition independently.
   * @evidence contracts/development/testing.md#independent-expectations The valid intensity and weight lie in [0, 1], while two and 1.5 exceed it. Two jawOpen rows violate channel uniqueness despite their individually valid weights.
   */
  test("validateExpressionResult admits a supported preset with unique channels whose intensity and weights lie in [0, 1]", (): void => {
    const valid: IAutoMovieConstraintValidation = AutoMovieEngineValidation.validateExpressionResult(
      makeExpression("happy", 0.8, [{ channel: "jawOpen", weight: 0.3 }]),
    );
    assert.deepEqual(valid.success, true, "valid");
    const intensity: IAutoMovieConstraintValidation = AutoMovieEngineValidation.validateExpressionResult(
      makeExpression("happy", 2),
    );
    assert.deepEqual(intensity.success, false, "intensity fails");
    assert.ok(hasViolation(intensity, "range", ".intensity"), "intensity range");
    const weight: IAutoMovieConstraintValidation = AutoMovieEngineValidation.validateExpressionResult(
      makeExpression("neutral", 0.5, [{ channel: "jawOpen", weight: 1.5 }]),
    );
    assert.deepEqual(weight.success, false, "weight fails");
    assert.ok(hasViolation(weight, "range", ".weight"), "weight range");
    const duplicate: IAutoMovieConstraintValidation = AutoMovieEngineValidation.validateExpressionResult(
      makeExpression("neutral", 0.5, [
        { channel: "jawOpen", weight: 0.3 },
        { channel: "jawOpen", weight: 0.6 },
      ]),
    );
    assert.deepEqual(duplicate.success, false, "duplicate fails");
    assert.ok(hasViolation(duplicate, "type", ".channel"), "duplicate channel");
  });
});

describe("AutoMovieEngineValidation.validatePoseResult", (): void => {
  /**
   * `validatePoseResult` admits a pose against its target rig: skeleton identity,
   * bone membership and uniqueness, range of motion and the root transform.
   *
   * Rig: the conventional three-bone test rig with the default elbow interval
   * ending at 150 degrees.
   *
   * Scenarios:
   *
   * 1. The conventional shoulder, elbow and hip pose succeeds.
   * 2. The same pose relabelled to skeleton "skeleton-2" fails with a type finding
   *    at `$input.skeleton`.
   * 3. A joint on `jaw`, which the rig lacks, fails with a type finding on `.bone`;
   *    `leftLowerArm` listed twice (30 and 60 degrees) fails with a type finding
   *    on `.bone`.
   * 4. Elbow flexion 175 exceeds the default 150 and fails with a rom finding on
   *    `.flexion`; with the elbow constraint widened to [0, 200] it validates.
   * 5. A root transform of translation (0, 1, 2), identity rotation and unit scale
   *    succeeds; a rotation with w = 2 fails with a range finding at
   *    `$input.root.rotation`; a scale y of 0 fails with a range finding at
   *    `$input.root.scale.y`.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Covers pose identity, named and unique joints, default and overridden limits, and root transform admission.
   * @evidence contracts/development/testing.md#behavioral-verification Calls validatePoseResult on the conventional rig with isolated substitutions of identity, bone, range or root records.
   * @evidence contracts/development/testing.md#independent-expectations The fixture names its rig and available bones, so the alternate id and absent or repeated bone are detectable. Elbow 175 exceeds the default 150 but fits the 200 override. Quaternion norm and positive scale are independent root conditions.
   */
  test("validatePoseResult admits a pose against its target rig: skeleton identity, bone membership and uniqueness, range of motion and the root transform", (): void => {
    const skeleton: IAutoMovieSkeleton = createSkeleton();
    assert.deepEqual(AutoMovieEngineValidation.validatePoseResult(createValidPose(), skeleton)
        .success, true, "valid");

    const relabelled: IAutoMovieConstraintValidation =
      AutoMovieEngineValidation.validatePoseResult(
        { ...createValidPose(), skeleton: "skeleton-2" },
        skeleton,
      );
    assert.deepEqual(relabelled.success, false, "relabelled fails");
    assert.ok(hasViolation(relabelled, "type", "$input.skeleton"), "skeleton id");

    const unknown: IAutoMovieConstraintValidation =
      AutoMovieEngineValidation.validatePoseResult(
        makePose([joint("jaw", { flexion: 10 })]),
        skeleton,
      );
    assert.deepEqual(unknown.success, false, "unknown bone fails");
    assert.ok(hasViolation(unknown, "type", ".bone"), "unknown bone");

    const duplicate: IAutoMovieConstraintValidation =
      AutoMovieEngineValidation.validatePoseResult(
        makePose([
          joint("leftLowerArm", { flexion: 30 }),
          joint("leftLowerArm", { flexion: 60 }),
        ]),
        skeleton,
      );
    assert.deepEqual(duplicate.success, false, "duplicate fails");
    assert.ok(hasViolation(duplicate, "type", ".bone"), "duplicate bone");

    const impossible: IAutoMovieConstraintValidation =
      AutoMovieEngineValidation.validatePoseResult(
        makePose([joint("leftLowerArm", { flexion: 175 })]),
        skeleton,
      );
    assert.deepEqual(impossible.success, false, "impossible fails");
    assert.ok(hasViolation(impossible, "rom", ".flexion"), "rom flexion");
    const widened: IAutoMovieSkeleton = {
      ...skeleton,
      bones: skeleton.bones.map((b: IAutoMovieBone): IAutoMovieBone =>
        b.bone === "leftLowerArm"
          ? {
              ...b,
              constraint: {
                flexion: { min: 0, max: 200 },
                abduction: null,
                twist: null,
              },
            }
          : b,
      ),
    };
    assert.deepEqual(AutoMovieEngineValidation.validatePoseResult(
        makePose([joint("leftLowerArm", { flexion: 175 })]),
        widened,
      ).success, true, "override widens");

    const root: IAutoMovieTransform = {
      translation: { x: 0, y: 1, z: 2 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
      scale: { x: 1, y: 1, z: 1 },
    };
    function rooted(transform: IAutoMovieTransform): IAutoMoviePose {
      return makePose([joint("leftLowerArm", { flexion: 30 })], transform);
    }
    assert.deepEqual(AutoMovieEngineValidation.validatePoseResult(rooted(root), skeleton)
        .success, true, "valid root");
    const turned: IAutoMovieConstraintValidation =
      AutoMovieEngineValidation.validatePoseResult(
        rooted({ ...root, rotation: { ...root.rotation, w: 2 } }),
        skeleton,
      );
    assert.deepEqual(turned.success, false, "non-unit rotation fails");
    assert.ok(hasViolation(turned, "range", "$input.root.rotation"), "rotation length");
    const flat: IAutoMovieConstraintValidation =
      AutoMovieEngineValidation.validatePoseResult(
        rooted({ ...root, scale: { ...root.scale, y: 0 } }),
        skeleton,
      );
    assert.deepEqual(flat.success, false, "zero scale fails");
    assert.ok(hasViolation(flat, "range", "$input.root.scale.y"), "scale y");
  });
});

describe("AutoMovieEngineValidation.validateRange", (): void => {
  /**
   * `validateRange` admits a scalar against independently open or closed
   * endpoints; the default interval is closed and the legacy form is open at the
   * lower end.
   *
   * Scenarios:
   *
   * 1. An open (0, 180) interval refuses 0, 180 and 181 at `$camera` with the
   *    expected text "(0, 180)", and accepts 0.001, 90 and 179.999.
   * 2. The default interval [0, 90] accepts 0 and 90; the legacy open-lower (0, 90]
   *    accepts 90; the refusal texts read "[0, 90]" for -1 and "(0, 90]" for 91.
   * 3. An unbounded maximum accepts the finite value 1 under either upper endpoint
   *    policy.
   * 4. Closed infinite endpoints admit every value, the infinities included; an open
   *    lower infinite end excludes -Infinity by IEEE order with one located
   *    diagnostic carrying the authored value.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Covers open and closed scalar bounds, interval text, values at machine extremes, and infinite values compared by IEEE order under unbounded endpoints.
   * @evidence contracts/development/testing.md#behavioral-verification Calls `validateRange` with explicit and default inclusivity. It checks rejection paths, diagnostic text, and preserved values, including infinite inputs when both bounds are infinite.
   * @evidence contracts/development/testing.md#independent-expectations The finite endpoints distinguish open from closed. Values -1 and 91 lie outside [0, 90]. Zero, both signed MAX_VALUE values and both infinities lie inside closed infinite bounds, and -Infinity is not above an open -Infinity end.
   */
  test("validateRange admits a scalar against independently open or closed endpoints; the default interval is closed and the legacy form is open at the lower end", (): void => {
    function camera(value: number): IAutoMovieConstraintViolation[] {
      const violations: IAutoMovieConstraintViolation[] = [];
      AutoMovieEngineValidation.validateRange(
        value,
        "$camera",
        0,
        180,
        "field",
        violations,
        false,
        false,
      );
      return violations;
    }
    for (const value of [0, 180, 181])
      assert.ok(camera(value).some(
          (item: IAutoMovieConstraintViolation): boolean =>
            item.path === "$camera" && item.expected.includes("(0, 180)"),
        ), `open refusal ${value}`);
    for (const value of [0.001, 90, 179.999])
      assert.deepEqual(camera(value), [], `open support ${value}`);
    const violations: IAutoMovieConstraintViolation[] = [];
    AutoMovieEngineValidation.validateRange(
      0,
      "$default",
      0,
      90,
      "field",
      violations,
    );
    AutoMovieEngineValidation.validateRange(
      90,
      "$default",
      0,
      90,
      "field",
      violations,
    );
    AutoMovieEngineValidation.validateRange(
      90,
      "$spot",
      0,
      90,
      "field",
      violations,
      false,
    );
    assert.deepEqual(violations, [], "legacy equalities");
    AutoMovieEngineValidation.validateRange(
      -1,
      "$default",
      0,
      90,
      "field",
      violations,
    );
    assert.ok(violations.some((item: IAutoMovieConstraintViolation): boolean =>
        item.expected.includes("[0, 90]"),
      ), "default bracket");
    AutoMovieEngineValidation.validateRange(
      91,
      "$spot",
      0,
      90,
      "field",
      violations,
      false,
    );
    assert.ok(violations.some((item: IAutoMovieConstraintViolation): boolean =>
        item.expected.includes("(0, 90]"),
      ), "legacy bracket");
    for (const inclusiveMax of [true, false]) {
      const unbounded: IAutoMovieConstraintViolation[] = [];
      AutoMovieEngineValidation.validateRange(
        1,
        "$unbounded",
        0,
        Infinity,
        "field",
        unbounded,
        true,
        inclusiveMax,
      );
      assert.deepEqual(unbounded, [], `unbounded ${inclusiveMax}`);
    }
    for (const value of [
      -Infinity,
      -Number.MAX_VALUE,
      0,
      Number.MAX_VALUE,
      Infinity,
    ]) {
      const findings: IAutoMovieConstraintViolation[] = [];
      AutoMovieEngineValidation.validateRange(
        value,
        "$unbounded",
        -Infinity,
        Infinity,
        "field",
        findings,
      );
      assert.deepEqual(findings, [], `closed unbounded range admits ${value}`);
    }
    const open: IAutoMovieConstraintViolation[] = [];
    AutoMovieEngineValidation.validateRange(
      -Infinity,
      "$open",
      -Infinity,
      Infinity,
      "field",
      open,
      false,
      false,
    );
    assert.ok(open.length === 1 &&
        open[0]!.kind === "range" &&
        open[0]!.path === "$open" &&
        open[0]!.expected === "field must be > -Infinity, but was -Infinity" &&
        Object.is(open[0]!.value, -Infinity), "an open lower infinite end excludes its own endpoint by IEEE order");
  });
});

describe("AutoMovieEngineValidation.validateTransformScalars", (): void => {
  /**
   * `validateTransformScalars` requires a unit rotation and every scale axis
   * above zero.
   *
   * Scenarios:
   *
   * 1. The identity transform with unit scale reports nothing.
   * 2. A zero y scale and a negative z scale report scale.y and scale.z only.
   * 3. A rotation of norm 2 reports at `rotation`.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Covers valid identity transform and independently located scale and quaternion failures.
   * @evidence contracts/development/testing.md#behavioral-verification Calls validateTransformScalars using the same translation and typed rotation or scale substitutions.
   * @evidence contracts/development/testing.md#independent-expectations Unit scale and quaternion satisfy the transform. Zero Y and negative Z violate their scalar bounds, and w = 2 has norm two and faults only the rotation.
   */
  test("validateTransformScalars requires a unit rotation and every scale axis above zero", (): void => {
    const rotation: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };
    const translation: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
    function run(
      transform: Parameters<
        typeof AutoMovieEngineValidation.validateTransformScalars
      >[0]["transform"],
    ): string[] {
      const collector: AutoMovieEngineViolationCollector =
        new AutoMovieEngineViolationCollector();
      AutoMovieEngineValidation.validateTransformScalars({
        transform,
        path: "$.t",
        label: "node",
        collector,
      });
      return collector.items.map((row: { path: string }): string => row.path);
    }
    assert.deepEqual(run({ translation, rotation, scale: { x: 1, y: 1, z: 1 } }), [], "identity");
    assert.deepEqual(run({ translation, rotation, scale: { x: 1, y: 0, z: -1 } }), ["$.t.scale.y", "$.t.scale.z"], "scale");
    assert.deepEqual(run({
        translation,
        rotation: { x: 0, y: 0, z: 0, w: 2 },
        scale: { x: 1, y: 1, z: 1 },
      }), ["$.t.rotation"], "rotation");
  });
});

describe("AutoMovieEngineValidation.validateColor", (): void => {
  /**
   * `validateColor` holds each linear channel and a stated alpha to [0, 1], a
   * stated hex label to `#RRGGBB`, and, when the channels are valid, that label
   * to the sRGB encoding of the channels in either case.
   *
   * Scenarios:
   *
   * 1. Mid grey with no alpha or hex, and white labelled `#FFFFFF`, pass.
   * 2. R = 1.5 and a = 2 are range findings at their channels.
   * 3. A label `red` is a type finding at `hex`.
   * 4. White labelled `#000000` contradicts its channels: a type finding at `hex`.
   * 5. With r out of range the label is not compared: only the range finding.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Covers channel range, optional and uppercase labels, malformed or contradictory swatches and dependent-validation order.
   * @evidence contracts/development/testing.md#behavioral-verification Calls validateColor on literal linear colors and collects the kind and path of each finding.
   * @evidence contracts/development/testing.md#independent-expectations White encodes white irrespective of hex letter case. The malformed word cannot be a six-digit swatch, black contradicts white, and an invalid numeric triple does not supply a comparison swatch.
   */
  test("validateColor holds each linear channel and a stated alpha to [0, 1], a stated hex label to #RRGGBB, and, when the channels are valid, that label to the sRGB encoding of the channels in either case", (): void => {
    function findings(color: IAutoMovieColor): string[][] {
      const collector: AutoMovieEngineViolationCollector =
        new AutoMovieEngineViolationCollector();
      AutoMovieEngineValidation.validateColor(color, "$c", collector);
      return collector.items.map(
        (item: IAutoMovieConstraintViolation): string[] => [item.kind, item.path],
      );
    }
    const white: IAutoMovieColor = { r: 1, g: 1, b: 1, a: null, hex: null };
    assert.deepEqual([
        findings({ r: 0.5, g: 0.5, b: 0.5, a: null, hex: null }),
        findings({ ...white, hex: "#FFFFFF" }),
        findings({ ...white, r: 1.5, a: 2 }),
        findings({ ...white, hex: "red" }),
        findings({ ...white, hex: "#000000" }),
        findings({ ...white, r: 1.5, hex: "#000000" }),
      ], [
        [],
        [],
        [
          ["range", "$c.r"],
          ["range", "$c.a"],
        ],
        [["type", "$c.hex"]],
        [["type", "$c.hex"]],
        [["range", "$c.r"]],
      ], "each color's findings");
  });
});
