import assert from "node:assert/strict";
import { nclose, vclose } from "@automovie/config";
import { type IAutoMovieAffordance, IAutoMovieBalanceSupportWindow, type IAutoMovieBodyCollisionResult, type IAutoMovieCollisionActor, IAutoMovieConstraintViolation, type IAutoMovieFootContactWindow, IAutoMovieKeyframe, IAutoMovieMotion, IAutoMoviePose, IAutoMovieSkeleton, IAutoMovieSpace, type IAutoMovieSupportResult, IAutoMovieTransform, IAutoMovieConstraintValidation, IAutoMovieVector3 } from "@automovie/interface";
import { describe, test } from "vitest";
import { hasViolation } from "../internal/test/archetypes/hasViolation";
import { namedFacts } from "../internal/test/archetypes/namedFacts";
import { validationHasNoWarnings } from "../internal/test/archetypes/validationHasNoWarnings";
import { validationHasWarning } from "../internal/test/archetypes/validationHasWarning";
import { validationHasWarningCount } from "../internal/test/archetypes/validationHasWarningCount";
import { violationCount } from "../internal/test/archetypes/violationCount";
import { makeMotion } from "../internal/test/engine/makeMotion";
import { AutoMovieEngineSpace } from "../space/AutoMovieEngineSpace";
import { AutoMovieEngineCollision } from "./AutoMovieEngineCollision";
import { AutoMovieEngineShapeValidation } from "./AutoMovieEngineShapeValidation";
import { AutoMovieEngineSupportValidation } from "./AutoMovieEngineSupportValidation";

describe("AutoMovieEngineSupportValidation.detectSupportToppling", (): void => {
  /**
   * `detectSupportToppling` compares a centre of mass with the convex hull of its
   * support contacts; `affordanceSupportContacts` places a stack-top's footprint
   * in the world.
   *
   * Fixture: the square support (0,0), (2,0), (2,2), (0,2) in xz, margin 0.02 by
   * default.
   *
   * Scenarios:
   *
   * 1. A centre at (1, 1), and one exactly on the edge x = 2, are stable: no
   *    warning, event or toppling.
   * 2. A centre at (3, 1) overhangs by 1: one warning, overshoot 1 - 0.02, fall
   *    direction +x, one `fall` event, tip edge on x = 2.
   * 3. With `physicsIntent` and no node: no warning, no toppling, the event kept
   *    with a null actor.
   * 4. The same corners in the crossed order (0,0), (2,2), (2,0), (0,2) classify (1,
   *
   *    1. As stable and (5, 1) as overhanging: the hull, not the polygon.
   * 5. Empty support is a type finding at `.support`; margin -1 a range finding at
   *    `.margin`.
   * 6. A unit-square stack-top 0.5 above a parent at (3, 0, 2) supports a centre at
   *    (3, 1, 2); 0.7 m along +x it overhangs and falls toward +x.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Covers support hull stability, overhang, intent and moving a stack-top footprint into world coordinates.
   * @evidence contracts/development/testing.md#behavioral-verification Calls detectSupportToppling with literal points and centres, then uses affordanceSupportContacts to form a placed unit-square support for two centres.
   * @evidence contracts/development/testing.md#independent-expectations The square's far edge at x = 2 gives the outward +X tip and an overhang one before allowance. Crossing input order leaves the convex hull unchanged. Moving 0.7 beyond a unit-square centre leaves its half-metre extent.
   */
  test("detectSupportToppling compares a centre of mass with the convex hull of its support contacts; affordanceSupportContacts places a stack-top's footprint in the world", (): void => {
    function v(x: number, z: number): IAutoMovieVector3 {
      return { x, y: 0, z };
    }
    const square: IAutoMovieVector3[] = [v(0, 0), v(2, 0), v(2, 2), v(0, 2)];
    function quiet(label: string, r: IAutoMovieSupportResult): void {
      return assert.ok(validationHasWarningCount(label, r.validation, 0) &&
          r.events.length === 0 &&
          r.toppling === null, label);
    }

    // 1.
    quiet(
      "centred",
      AutoMovieEngineSupportValidation.detectSupportToppling({
        node: "crate",
        centerOfMass: v(1, 1),
        support: square,
      }),
    );
    quiet(
      "on the edge",
      AutoMovieEngineSupportValidation.detectSupportToppling({
        centerOfMass: v(2, 1),
        support: square,
      }),
    );

    // 2.
    const topple: IAutoMovieSupportResult =
      AutoMovieEngineSupportValidation.detectSupportToppling({
        node: "crate",
        centerOfMass: v(3, 1),
        support: square,
      });
    assert.ok(validationHasWarningCount("overhang", topple.validation, 1) &&
        topple.toppling !== null &&
        nclose(topple.toppling.overshoot, 1 - 0.02) &&
        vclose(topple.toppling.fallDirection, v(1, 0)) &&
        nclose(topple.toppling.tipEdgeStart.x, 2) &&
        nclose(topple.toppling.tipEdgeEnd.x, 2), "overhang");
    assert.deepEqual(topple.events.map((e) => e.kind), ["fall"], "fall event");

    // 3.
    const intended: IAutoMovieSupportResult =
      AutoMovieEngineSupportValidation.detectSupportToppling({
        centerOfMass: v(3, 1),
        support: square,
        physicsIntent: "levitates",
      });
    assert.ok(validationHasWarningCount("intent", intended.validation, 0) &&
        intended.toppling === null &&
        intended.events.length === 1 &&
        intended.events[0]!.actor === null, "intent");

    // 4.
    const crossed: IAutoMovieVector3[] = [v(0, 0), v(2, 2), v(2, 0), v(0, 2)];
    quiet(
      "crossed centred",
      AutoMovieEngineSupportValidation.detectSupportToppling({
        centerOfMass: v(1, 1),
        support: crossed,
      }),
    );
    assert.ok(validationHasWarningCount(
        "crossed overhang",
        AutoMovieEngineSupportValidation.detectSupportToppling({
          centerOfMass: v(5, 1),
          support: crossed,
        }).validation,
        1,
      ), "crossed overhang");

    // 5.
    assert.ok(hasViolation(
        AutoMovieEngineSupportValidation.detectSupportToppling({
          centerOfMass: v(0, 0),
          support: [],
        }).validation,
        "type",
        ".support",
      ), "empty support");
    assert.ok(hasViolation(
        AutoMovieEngineSupportValidation.detectSupportToppling({
          centerOfMass: v(0, 0),
          support: square,
          margin: -1,
        }).validation,
        "range",
        ".margin",
      ), "negative margin");

    // 6.
    const identity = { x: 0, y: 0, z: 0, w: 1 };
    const unit = { x: 1, y: 1, z: 1 };
    const top: IAutoMovieAffordance = {
      id: "top",
      kind: "stack-top",
      frame: {
        translation: { x: 0, y: 0.5, z: 0 },
        rotation: identity,
        scale: unit,
      },
      extent: [
        { x: -0.5, y: 0, z: -0.5 },
        { x: 0.5, y: 0, z: -0.5 },
        { x: 0.5, y: 0, z: 0.5 },
        { x: -0.5, y: 0, z: 0.5 },
      ],
    };
    const support: IAutoMovieVector3[] =
      AutoMovieEngineSpace.affordanceSupportContacts({
        affordance: top,
        parentWorld: {
          translation: { x: 3, y: 0, z: 2 },
          rotation: identity,
          scale: unit,
        },
      });
    quiet(
      "stacked",
      AutoMovieEngineSupportValidation.detectSupportToppling({
        node: "crateB",
        centerOfMass: { x: 3, y: 1, z: 2 },
        support,
      }),
    );
    const overhung: IAutoMovieSupportResult =
      AutoMovieEngineSupportValidation.detectSupportToppling({
        node: "crateB",
        centerOfMass: { x: 3.7, y: 1, z: 2 },
        support,
      });
    assert.ok(validationHasWarningCount("stack overhang", overhung.validation, 1) &&
        overhung.toppling !== null &&
        vclose(overhung.toppling.fallDirection, { x: 1, y: 0, z: 0 }), "stack overhang");
  });
});

describe("AutoMovieEngineSupportValidation prepared support contacts", (): void => {
  function v(x: number, z: number, y: number = 0): IAutoMovieVector3 {
    return { x, y, z };
  }

  /** A lone 2×2 table top at height 1 over void: nothing else to rest on. */
  const space: IAutoMovieSpace = {
    id: "set",
    surfaces: [
      {
        id: "table",
        kind: "platform",
        polygon: [v(0, 0), v(2, 0), v(2, 2), v(0, 2)],
        anchor: { x: 0, y: 1, z: 0 },
        rampTo: null,
      },
      {
        id: "slope",
        kind: "ramp",
        polygon: [v(10, 0), v(14, 0), v(14, 4), v(10, 4)],
        anchor: { x: 10, y: 0, z: 0 },
        rampTo: { x: 14, y: 2, z: 0 },
      },
    ],
    walkable: [],
  };

  /**
   * Prepared contact projection finds support for objects, including on no-go tops.
   *
   * Scenarios:
   *
   * 1. A box footprint centered on the table yields four contacts, all at the table
   *    height.
   * 2. On a ramp the contacts carry the interpolated per-corner heights (hand
   *    oracle: 0→2 over x=10..14 gives 0.5 at x=11, 1.5 at x=13).
   * 3. A centered box is stable: `detectSupportToppling` over the derived contacts
   *    reports no topple.
   * 4. Half off the table edge only the on-table corners contact, and the center of
   *    mass overhangs: the same call now suggests a topple.
   * 5. Fully over void there are no contacts, and the topple judgment rejects the
   *    empty support with a `type` violation (its existing guard).
   *
   * @evidence contracts/development/testing.md#behavioral-verification Prepares a single contact reader from the table and slope, then passes the projected centered, overhanging and void footprints to detectSupportToppling. Checks heights, retained coordinates, positive topple overshoot and the empty-support refusal.
   * @evidence contracts/development/testing.md#independent-expectations The table footprint includes four centered corners at height 1 but only the x=1.5 pair of a half-overhanging footprint. Ramp rise 2 over span 4 gives heights 0.5 and 1.5 at x=11 and 13. Center x=2 is outside the remaining support segment x=1.5; assertions require positive rather than exact overshoot.
   * @evidence contracts/development/common.md#meaningful-documentation Checks per-corner contacts on a flat surface and ramp. Exercises centered, overhanging and unsupported footprints through the topple check and observes the empty-support refusal.
   */
  test("prepared contact projection finds support for objects, including on no-go tops", (): void => {
    const contacts: ReturnType<
      typeof AutoMovieEngineSpace.prepareSupportContacts
    > = AutoMovieEngineSpace.prepareSupportContacts(space);
    const centered: IAutoMovieVector3[] = contacts([
      v(0.5, 0.5),
      v(1.5, 0.5),
      v(1.5, 1.5),
      v(0.5, 1.5),
    ]);
    assert.deepEqual(centered.length, 4, "centered box has four contacts");
    assert.ok(centered.every((contact: IAutoMovieVector3): boolean =>
        nclose(contact.y, 1),
      ), "contacts sit at the table height");
    assert.ok(vclose(centered[0]!, { x: 0.5, y: 1, z: 0.5 }), "contact keeps its plan position");

    const onRamp: IAutoMovieVector3[] = contacts([v(11, 1), v(13, 1)]);
    assert.deepEqual(namedFacts([
        ["ncloseOnRamp0", (): boolean => nclose(onRamp[0]!.y, 0.5)],
        ["ncloseOnRamp1", (): boolean => nclose(onRamp[1]!.y, 1.5)],
      ]), { ncloseOnRamp0: true, ncloseOnRamp1: true }, "ramp contacts interpolate");

    const stable: ReturnType<
      typeof AutoMovieEngineSupportValidation.detectSupportToppling
    > = AutoMovieEngineSupportValidation.detectSupportToppling({
      node: "crate",
      centerOfMass: { x: 1, y: 1.2, z: 1 },
      support: centered,
    });
    assert.deepEqual(stable.toppling, null, "centered box is stable");
    assert.deepEqual(stable.validation.success, true, "stable box validates");

    const halfOff: IAutoMovieVector3[] = contacts([
      v(1.5, 0.5),
      v(2.5, 0.5),
      v(2.5, 1.5),
      v(1.5, 1.5),
    ]);
    assert.deepEqual(halfOff.length, 2, "overhanging corners skipped");
    assert.ok(vclose(halfOff[0]!, v(1.5, 0.5, 1)) &&
        vclose(halfOff[1]!, v(1.5, 1.5, 1)), "the retained corners lie on the table");
    const toppling: ReturnType<
      typeof AutoMovieEngineSupportValidation.detectSupportToppling
    > = AutoMovieEngineSupportValidation.detectSupportToppling({
      node: "crate",
      centerOfMass: { x: 2, y: 1.2, z: 1 },
      support: halfOff,
    });
    assert.deepEqual(namedFacts([
        ["topplingToppling", (): boolean => toppling.toppling !== null],
        [
          "topplingTopplingOvershoot",
          (): boolean =>
            toppling.toppling !== null && toppling.toppling.overshoot > 0,
        ],
      ]), { topplingToppling: true, topplingTopplingOvershoot: true }, "half-off box topples");

    const overVoid: IAutoMovieVector3[] = contacts([v(50, 50), v(51, 50)]);
    assert.deepEqual(overVoid.length, 0, "void footprint has no contacts");
    assert.ok(hasViolation(
        AutoMovieEngineSupportValidation.detectSupportToppling({
          centerOfMass: { x: 50, y: 1, z: 50 },
          support: overVoid,
        }).validation,
        "type",
        ".support",
      ), "empty support rejected by the topple judge");
  });
});

describe("AutoMovieEngineSupportValidation.validateBalanceSupport", (): void => {
  function restAt(x: number, y: number, z: number): IAutoMovieTransform {
    return {
      translation: { x, y, z },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
      scale: { x: 1, y: 1, z: 1 },
    };
  }

  function skeleton(centerX: number, centerZ: number): IAutoMovieSkeleton {
    return {
      id: `balance-${centerX}-${centerZ}`,
      bones: [
        { bone: "hips", parent: null, rest: restAt(0, 1, 0), constraint: null },
        {
          bone: "spine",
          parent: "hips",
          rest: restAt(centerX, 0.5, centerZ),
          constraint: null,
        },
        {
          bone: "leftFoot",
          parent: "hips",
          rest: restAt(-0.2, -1, 0),
          constraint: null,
        },
        {
          bone: "rightFoot",
          parent: "hips",
          rest: restAt(0.2, -1, 0),
          constraint: null,
        },
        {
          bone: "leftToes",
          parent: "leftFoot",
          rest: restAt(0, 0, 0.4),
          constraint: null,
        },
        {
          bone: "rightToes",
          parent: "rightFoot",
          rest: restAt(0, 0, 0.4),
          constraint: null,
        },
      ],
    };
  }

  function root(): IAutoMovieTransform {
    return {
      translation: { x: 0, y: 0, z: 0 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
      scale: { x: 1, y: 1, z: 1 },
    };
  }

  function pose(target: IAutoMovieSkeleton): IAutoMoviePose {
    return {
      skeleton: target.id,
      root: root(),
      joints: [],
    };
  }

  function key(target: IAutoMovieSkeleton, time: number): IAutoMovieKeyframe {
    return {
      time,
      pose: pose(target),
      expression: null,
      easing: "linear",
      bezier: null,
    };
  }

  function motion(target: IAutoMovieSkeleton): IAutoMovieMotion {
    return makeMotion([key(target, 0), key(target, 1)], 1);
  }

  /**
   * `validateBalanceSupport` pins the balance heuristic: callers declare a
   * support window, the validator projects the center of mass and support
   * contacts to XZ, then warns when COM falls outside the support hull margin.
   * With an explicit `centerBone` the COM is that single bone; omitted, it is the
   * segment-mass-weighted whole-body COM (#1184).
   *
   * Scenarios:
   *
   * 1. A single-bone (`spine`) COM beyond a two-foot support segment reports a
   *    physics violation on
   *    `$input.supports[i].samples[j].centerOfMass.supportDistance`.
   * 2. Widening the margin leaves the same segment case successful; the marker
   *    suppresses warnings.
   * 3. One-foot support and the whole-body COM pass when the COM is on the support
   *    point or segment.
   * 4. A convex four-point foot/toe hull leaves interior and edge cases successful
   *    and warns for an outside COM.
   * 5. The mass-weighted whole-body COM (#1184) warns on a forward-leaning trunk
   *    that a single-hips proxy misses: the pelvis stays over the feet while the
   *    weighted joint-position estimate has pitched past them.
   * 6. Invalid support annotations and invalid sample rates report deterministic
   *    non-physics failures before sampling.
   * 7. Each reversed or empty support interval reports its own temporal violation
   *    before the shared grid reads it.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Covers foot support margins, mass-weighted balance, intent suppression and refusal of invalid windows or settings.
   * @evidence contracts/development/testing.md#behavioral-verification Calls validateBalanceSupport on stock pose and support fixtures that vary the support hull, requested centre, limit and temporal input.
   * @evidence contracts/development/testing.md#independent-expectations Projected line and polygon fixtures expose known interior, edge and outside positions. The leaned trunk moves the weighted centre past the feet while the pelvis stays within the segment. Invalid temporal windows retain their own paths.
   */
  test("validateBalanceSupport pins the balance heuristic: callers declare a support window, the validator projects the center of mass and support contacts to XZ, then warns when COM falls outside the support hull margin", (): void => {
    const outsideLine: IAutoMovieSkeleton = skeleton(0.5, 0);
    const rejected: IAutoMovieConstraintValidation =
      AutoMovieEngineSupportValidation.validateBalanceSupport({
        motion: motion(outsideLine),
        skeleton: outsideLine,
        supports: [
          {
            centerBone: "spine",
            supportBones: ["leftFoot", "rightFoot"],
            start: 0,
            end: 1,
            margin: 0.05,
          },
        ],
        sampleRate: 1,
      });
    assert.ok(validationHasWarning(
        "balance support rejection",
        rejected,
        "physics",
        "$input.supports[0].samples[0].centerOfMass.supportDistance",
      ), "balance support warns but succeeds");
    const first: IAutoMovieConstraintViolation | undefined | null =
      rejected.success === true
        ? (rejected.warnings ?? []).find(
            (v: IAutoMovieConstraintViolation): boolean =>
              v.path.includes("samples[0]"),
          )
        : null;
    assert.deepEqual(namedFacts([
        ["firstKindPhysics", (): boolean => first?.kind === "physics"],
        [
          "ncloseFirstOvershoot",
          (): boolean =>
            first?.kind === "physics" && nclose(first.overshoot ?? -1, 0.25),
        ],
      ]), { firstKindPhysics: true, ncloseFirstOvershoot: true }, "balance support overshoot");

    // physicsIntent (wire-fu / a deliberately off-balance pose) suppresses it.
    const acknowledged: IAutoMovieConstraintValidation =
      AutoMovieEngineSupportValidation.validateBalanceSupport({
        motion: motion(outsideLine),
        skeleton: outsideLine,
        supports: [
          {
            centerBone: "spine",
            supportBones: ["leftFoot", "rightFoot"],
            start: 0,
            end: 1,
            margin: 0.05,
          },
        ],
        sampleRate: 1,
        physicsIntent: "wire-fu",
      });
    assert.ok(validationHasNoWarnings("acknowledged imbalance", acknowledged), "acknowledged imbalance is clean");

    assert.deepEqual(AutoMovieEngineSupportValidation.validateBalanceSupport({
        motion: motion(outsideLine),
        skeleton: outsideLine,
        supports: [
          {
            centerBone: "spine",
            supportBones: ["leftFoot", "rightFoot"],
            start: 0,
            end: 1,
            margin: 0.3,
          },
        ],
        sampleRate: 1,
      }).success, true, "margin accepts line support");

    const oneFoot: IAutoMovieSkeleton = skeleton(-0.2, 0);
    assert.deepEqual(AutoMovieEngineSupportValidation.validateBalanceSupport({
        motion: motion(oneFoot),
        skeleton: oneFoot,
        supports: [
          {
            centerBone: "spine",
            supportBones: ["leftFoot"],
            start: 0,
            end: 1,
            margin: 0,
          },
        ],
        sampleRate: 1,
      }).success, true, "one-foot support succeeds");

    const defaultCenter: IAutoMovieSkeleton = skeleton(0, 0);
    assert.deepEqual(AutoMovieEngineSupportValidation.validateBalanceSupport({
        motion: motion(defaultCenter),
        skeleton: defaultCenter,
        supports: [{ supportBones: ["leftFoot", "rightFoot"], start: 0, end: 1 }],
      }).success, true, "whole-body COM over an upright rig stays within the foot segment");

    // #1184: a forward-leaning trunk pitches the whole-body COM past the feet,
    // which the mass-weighted default catches but a single-hips proxy misses:
    // the pelvis stays over the feet while the heavy trunk has tipped forward.
    const leaningTrunk: IAutoMovieSkeleton = {
      id: "leaning",
      bones: [
        { bone: "hips", parent: null, rest: restAt(0, 1, 0), constraint: null },
        {
          bone: "chest",
          parent: "hips",
          rest: restAt(0, 0.5, 1),
          constraint: null,
        },
        {
          bone: "leftFoot",
          parent: "hips",
          rest: restAt(-0.2, -1, 0),
          constraint: null,
        },
        {
          bone: "rightFoot",
          parent: "hips",
          rest: restAt(0.2, -1, 0),
          constraint: null,
        },
      ],
    };
    const leanDefault: IAutoMovieConstraintValidation =
      AutoMovieEngineSupportValidation.validateBalanceSupport({
        motion: motion(leaningTrunk),
        skeleton: leaningTrunk,
        supports: [
          {
            supportBones: ["leftFoot", "rightFoot"],
            start: 0,
            end: 1,
            margin: 0.05,
          },
        ],
        sampleRate: 1,
      });
    assert.ok(validationHasWarning(
        "mass-weighted balance support",
        leanDefault,
        "physics",
        "$input.supports[0].samples[0].centerOfMass.supportDistance",
      ), "mass-weighted COM warns on a forward-leaning trunk");
    const leanHips: IAutoMovieConstraintValidation =
      AutoMovieEngineSupportValidation.validateBalanceSupport({
        motion: motion(leaningTrunk),
        skeleton: leaningTrunk,
        supports: [
          {
            centerBone: "hips",
            supportBones: ["leftFoot", "rightFoot"],
            start: 0,
            end: 1,
            margin: 0.05,
          },
        ],
        sampleRate: 1,
      });
    assert.ok(validationHasNoWarnings("single-hips balance proxy", leanHips), "the single-hips proxy misses the same lean (pelvis stays over the feet)");

    const insidePolygon: IAutoMovieSkeleton = skeleton(0, 0.2);
    assert.deepEqual(AutoMovieEngineSupportValidation.validateBalanceSupport({
        motion: motion(insidePolygon),
        skeleton: insidePolygon,
        supports: [
          {
            centerBone: "spine",
            supportBones: ["leftFoot", "rightFoot", "rightToes", "leftToes"],
            start: 0,
            end: 1,
            margin: 0,
          },
        ],
        sampleRate: 1,
      }).success, true, "polygon support succeeds");

    const edgePolygon: IAutoMovieSkeleton = skeleton(0, 0);
    assert.deepEqual(AutoMovieEngineSupportValidation.validateBalanceSupport({
        motion: motion(edgePolygon),
        skeleton: edgePolygon,
        supports: [
          {
            centerBone: "spine",
            supportBones: ["leftFoot", "rightFoot", "rightToes", "leftToes"],
            start: 0,
            end: 1,
            margin: 0,
          },
        ],
        sampleRate: 1,
      }).success, true, "polygon edge support succeeds");

    assert.deepEqual(AutoMovieEngineSupportValidation.validateBalanceSupport({
        motion: motion(insidePolygon),
        skeleton: insidePolygon,
        supports: [
          {
            centerBone: "spine",
            supportBones: ["leftFoot", "rightFoot", "rightToes", "leftToes"],
            start: 0,
            end: 0.75,
            margin: 0,
          },
        ],
        sampleRate: 2,
      }).success, true, "fractional sample window succeeds");

    const outsidePolygon: IAutoMovieSkeleton = skeleton(0.5, 0.2);
    const polygonRejected: IAutoMovieConstraintValidation =
      AutoMovieEngineSupportValidation.validateBalanceSupport({
        motion: motion(outsidePolygon),
        skeleton: outsidePolygon,
        supports: [
          {
            centerBone: "spine",
            supportBones: ["leftFoot", "rightFoot", "rightToes", "leftToes"],
            start: 0,
            end: 1,
            margin: 0.05,
          },
        ],
        sampleRate: 1,
        path: "$balance",
      });
    assert.ok(validationHasWarning(
        "polygon balance support",
        polygonRejected,
        "physics",
        "$balance.supports[0].samples[0].centerOfMass.supportDistance",
      ), "polygon support warns but succeeds");

    {
        const invalid: IAutoMovieConstraintValidation =
          AutoMovieEngineSupportValidation.validateBalanceSupport({
            motion: motion(defaultCenter),
            skeleton: defaultCenter,
            supports: [
              {
                centerBone: "rightHand",
                supportBones: [],
                start: 1,
                end: 0,
                margin: -1,
              },
              {
                centerBone: "spine",
                supportBones: ["leftFoot", "leftFoot", "rightHand"],
                start: 0,
                end: 1,
                margin: 0,
              },
              {
                centerBone: "spine",
                supportBones: ["rightHand"],
                start: 0,
                end: 1,
                margin: 0,
              },
            ],
            sampleRate: 0,
            path: "$balancePlan",
          });
        assert.ok(hasViolation(invalid, "type", "$balancePlan.supports[0].centerBone"), "invalid center bone");
        assert.ok(hasViolation(invalid, "type", "$balancePlan.supports[0].supportBones"), "invalid empty supports");
        assert.ok(hasViolation(invalid, "type", "$balancePlan.supports[1].supportBones"), "invalid support missing bone");
        assert.ok(hasViolation(invalid, "type", "$balancePlan.supports[2].supportBones"), "invalid first support bone missing");
        assert.ok(hasViolation(invalid, "temporal", "$balancePlan.supports[0]"), "invalid window");
        assert.ok(hasViolation(invalid, "range", "$balancePlan.supports[0].margin"), "invalid negative margin");
        assert.ok(hasViolation(invalid, "range", "$balancePlan.sampleRate"), "invalid sample rate");
        assert.deepEqual(violationCount(invalid), 7, "invalid balance count");
        const invalidCenterOnly: IAutoMovieConstraintValidation =
          AutoMovieEngineSupportValidation.validateBalanceSupport({
            motion: motion(defaultCenter),
            skeleton: defaultCenter,
            supports: [
              {
                centerBone: "rightHand",
                supportBones: ["leftFoot"],
                start: 0,
                end: 1,
                margin: 0,
              },
            ],
            sampleRate: 1,
            path: "$centerOnly",
          });
        assert.ok(hasViolation(
            invalidCenterOnly,
            "type",
            "$centerOnly.supports[0].centerBone",
          ), "invalid center-only bone");
        assert.deepEqual(violationCount(invalidCenterOnly), 1, "invalid center-only count");
        const invalidEmptySupportOnly: IAutoMovieConstraintValidation =
          AutoMovieEngineSupportValidation.validateBalanceSupport({
            motion: motion(defaultCenter),
            skeleton: defaultCenter,
            supports: [
              {
                centerBone: "spine",
                supportBones: [],
                start: 0,
                end: 1,
                margin: 0,
              },
            ],
            sampleRate: 1,
            path: "$emptySupportOnly",
          });
        assert.ok(hasViolation(
            invalidEmptySupportOnly,
            "type",
            "$emptySupportOnly.supports[0].supportBones",
          ), "invalid empty-support-only window");
        assert.deepEqual(violationCount(invalidEmptySupportOnly), 1, "invalid empty-support-only count");
        const invalidSupportOnly: IAutoMovieConstraintValidation =
          AutoMovieEngineSupportValidation.validateBalanceSupport({
            motion: motion(defaultCenter),
            skeleton: defaultCenter,
            supports: [
              {
                centerBone: "spine",
                supportBones: ["rightHand"],
                start: 0,
                end: 1,
                margin: 0,
              },
            ],
            sampleRate: 1,
            path: "$supportOnly",
          });
        assert.ok(hasViolation(
            invalidSupportOnly,
            "type",
            "$supportOnly.supports[0].supportBones",
          ), "invalid support-only missing bone");
        assert.deepEqual(violationCount(invalidSupportOnly), 1, "invalid support-only count");
        const invalidMarginOnly: IAutoMovieConstraintValidation =
          AutoMovieEngineSupportValidation.validateBalanceSupport({
            motion: motion(defaultCenter),
            skeleton: defaultCenter,
            supports: [
              {
                centerBone: "spine",
                supportBones: ["leftFoot"],
                start: 0,
                end: 1,
                margin: -1,
              },
            ],
            sampleRate: 1,
            path: "$marginOnly",
          });
        assert.ok(hasViolation(invalidMarginOnly, "range", "$marginOnly.supports[0].margin"), "invalid margin-only support");
        assert.deepEqual(violationCount(invalidMarginOnly), 1, "invalid margin-only count");
        for (const rate of [0, Infinity, -Infinity]) {
          const invalidRate: IAutoMovieConstraintValidation =
            AutoMovieEngineSupportValidation.validateBalanceSupport({
              motion: motion(defaultCenter),
              skeleton: defaultCenter,
              supports: [{ supportBones: ["leftFoot"], start: 0, end: 1 }],
              sampleRate: rate,
              path: "$rate",
            });
          assert.ok(hasViolation(invalidRate, "range", "$rate.sampleRate"), "unusable sample rate");
          assert.deepEqual(violationCount(invalidRate), 1, "one rate finding");
        }
    }

    const windows: readonly (readonly [number, number])[] = [
      [1, 0],
      [1, 1],
    ];
    const invalidWindows: IAutoMovieConstraintValidation =
      AutoMovieEngineSupportValidation.validateBalanceSupport({
        motion: motion(defaultCenter),
        skeleton: defaultCenter,
        supports: windows.map(
          ([start, end]): IAutoMovieBalanceSupportWindow => ({
            supportBones: ["leftFoot"],
            start,
            end,
          }),
        ),
        sampleRate: 2,
        path: "$clock",
      });
    assert.ok(violationCount(invalidWindows) === windows.length &&
        windows.every(
          (_window: readonly [number, number], index: number): boolean =>
            hasViolation(invalidWindows, "temporal", `$clock.supports[${index}]`),
        ), "each empty or reversed support window has exactly its own temporal finding");
  });
});

describe("AutoMovieEngineSupportValidation detached bones", (): void => {
  function restAt(x: number, y: number, z: number): IAutoMovieTransform {
    return {
      translation: { x, y, z },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
      scale: { x: 1, y: 1, z: 1 },
    };
  }

  /**
   * A skeleton with a **detached** bone: `leftFoot` is declared, but its parent
   * `leftLowerLeg` is absent, so its chain never reaches the null-parent root
   * (`hips`). `skeleton.bones` membership sees `leftFoot`, yet `resolvePose`'s
   * root-anchored walk never visits it.
   */
  const DETACHED_SKELETON: IAutoMovieSkeleton = {
    id: "detached",
    bones: [
      { bone: "hips", parent: null, rest: restAt(0, 1, 0), constraint: null },
      {
        bone: "leftFoot",
        parent: "leftLowerLeg",
        rest: restAt(0, -0.9, 0),
        constraint: null,
      },
    ],
  };

  const restPose: IAutoMoviePose = {
    skeleton: DETACHED_SKELETON.id,
    root: null,
    joints: [],
  };

  function key(time: number): IAutoMovieKeyframe {
    return {
      time,
      pose: restPose,
      expression: null,
      easing: "linear",
      bezier: null,
    };
  }

  const MOTION: IAutoMovieMotion = {
    id: "motion-detached",
    skeleton: DETACHED_SKELETON.id,
    duration: 1,
    loop: "none",
    keyframes: [key(0), key(1)],
  };

  /**
   * A physics validator's bone membership is checked against the DECLARED set
   * (`skeleton.bones`), but `resolvePose` returns only the FK-REACHABLE set: the
   * bones its root-anchored walk visits. A declared-but-detached bone slips the
   * gap: the declared check passes, yet the resolved lookup comes back empty, and
   * the old code asserted it non-null and crashed. A validator must be total:
   * malformed input becomes a violation, never a thrown exception (the #593
   * severity/ledger contract, the same totality #685/#688 restored for the
   * collision oracle).
   *
   * `validateFootSkate`, `validateBalanceSupport`, and the capsule validators
   * (`validateSelfIntersection`, `detectBodyCollision`, #1056) must all report
   * the detached bone as a `type` violation and never throw, while a normal
   * (fully-reachable) rig keeps validating exactly as before.
   *
   * Scenarios:
   *
   * 1. Detached foot contact, balance center and balance support each report a
   *    located reachability error.
   * 2. Detached self-intersection endpoints and both collision actors report their
   *    endpoint paths; collision emits no events or response.
   * 3. An absent foot reports must-exist rather than not-reachable, and a connected
   *    rig succeeds for footskate and balance.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Covers detached endpoint reachability, absent bones and connected controls in four physics validators.
   * @evidence contracts/development/testing.md#behavioral-verification Calls foot skate, balance support, self-intersection and body collision on rigs whose relevant named bones are detached or unspecified.
   * @evidence contracts/development/testing.md#independent-expectations A bone with no path from a root has no resolved frame despite being declared. That differs from an undeclared bone and from a connected control. Missing collision endpoints cannot witness a contact or response.
   */
  test("A physics validator's bone membership is checked against the DECLARED set (skeleton.bones), but resolvePose returns only the FK-REACHABLE set: the bones its root-anchored walk visits", (): void => {
    // footskate: a contact on the detached bone reports, does not crash.
    const foot: IAutoMovieConstraintValidation =
      AutoMovieEngineSupportValidation.validateFootSkate({
        motion: MOTION,
        skeleton: DETACHED_SKELETON,
        contacts: [{ bone: "leftFoot", start: 0, end: 1 }],
      });
    assert.deepEqual(namedFacts([
        [
          "hasViolationFootType",
          (): boolean => hasViolation(foot, "type", "contacts[0].bone"),
        ],
        ["footSuccess", (): boolean => foot.success === false],
        [
          "footViolationsV",
          (): boolean =>
            foot.success === false &&
            foot.errors.some((v: IAutoMovieConstraintViolation): boolean =>
              v.expected.includes("not reachable"),
            ),
        ],
      ]), { hasViolationFootType: true, footSuccess: true, footViolationsV: true }, "footskate: detached contact bone is a reachability violation, not a crash");

    // balance: a detached centerBone reports, does not crash.
    const center: IAutoMovieConstraintValidation =
      AutoMovieEngineSupportValidation.validateBalanceSupport({
        motion: MOTION,
        skeleton: DETACHED_SKELETON,
        supports: [
          { centerBone: "leftFoot", supportBones: ["hips"], start: 0, end: 1 },
        ],
      });
    assert.deepEqual(namedFacts([
        [
          "hasViolationCenterType",
          (): boolean => hasViolation(center, "type", "supports[0].centerBone"),
        ],
        ["centerSuccess", (): boolean => center.success === false],
        [
          "centerViolationsV",
          (): boolean =>
            center.success === false &&
            center.errors.some((v: IAutoMovieConstraintViolation): boolean =>
              v.expected.includes("not reachable"),
            ),
        ],
      ]), {
        hasViolationCenterType: true,
        centerSuccess: true,
        centerViolationsV: true,
      }, "balance: detached centerBone is a reachability violation, not a crash");

    // balance: a detached support bone reports, does not crash.
    const support: IAutoMovieConstraintValidation =
      AutoMovieEngineSupportValidation.validateBalanceSupport({
        motion: MOTION,
        skeleton: DETACHED_SKELETON,
        supports: [
          { centerBone: "hips", supportBones: ["leftFoot"], start: 0, end: 1 },
        ],
      });
    assert.deepEqual(namedFacts([
        [
          "hasViolationSupportType",
          (): boolean =>
            hasViolation(support, "type", "supports[0].supportBones"),
        ],
        ["supportSuccess", (): boolean => support.success === false],
        [
          "supportViolationsV",
          (): boolean =>
            support.success === false &&
            support.errors.some((v: IAutoMovieConstraintViolation): boolean =>
              v.expected.includes("not reachable"),
            ),
        ],
      ]), {
        hasViolationSupportType: true,
        supportSuccess: true,
        supportViolationsV: true,
      }, "balance: detached support bone is a reachability violation, not a crash");

    // self-intersection: a capsule endpoint on the detached bone reports at the
    // endpoint's own path, does not crash (#1056).
    const capsule: IAutoMovieConstraintValidation =
      AutoMovieEngineShapeValidation.validateSelfIntersection({
        motion: MOTION,
        skeleton: DETACHED_SKELETON,
        pairs: [
          {
            first: { from: "hips", to: "leftFoot", radius: 0.1 },
            second: { from: "leftFoot", to: "hips", radius: 0.1 },
          },
        ],
      });
    assert.deepEqual(namedFacts([
        [
          "hasViolationCapsuleType",
          (): boolean => hasViolation(capsule, "type", "pairs[0].first.to"),
        ],
        [
          "hasViolationCapsuleType2",
          (): boolean => hasViolation(capsule, "type", "pairs[0].second.from"),
        ],
        ["capsuleSuccess", (): boolean => capsule.success === false],
        [
          "capsuleViolationsV",
          (): boolean =>
            capsule.success === false &&
            capsule.errors.some((v: IAutoMovieConstraintViolation): boolean =>
              v.expected.includes("not reachable"),
            ),
        ],
      ]), {
        hasViolationCapsuleType: true,
        hasViolationCapsuleType2: true,
        capsuleSuccess: true,
        capsuleViolationsV: true,
      }, "self-intersection: detached capsule endpoint is a reachability violation, not a crash");

    // body collision: a detached endpoint on either actor reports, does not
    // crash, and sampling is skipped (#1056).
    function actor(node: string): IAutoMovieCollisionActor {
      return {
        node,
        skeleton: DETACHED_SKELETON,
        motion: MOTION,
        capsules: [{ from: "hips", to: "leftFoot", radius: 0.1 }],
        body: null,
      };
    }
    const collision: IAutoMovieBodyCollisionResult =
      AutoMovieEngineCollision.detectBodyCollision({
        a: actor("a"),
        b: actor("b"),
      });
    assert.deepEqual(namedFacts([
        [
          "hasViolationCollisionValidation",
          (): boolean =>
            hasViolation(collision.validation, "type", "a.capsules[0].to"),
        ],
        [
          "hasViolationCollisionValidation2",
          (): boolean =>
            hasViolation(collision.validation, "type", "b.capsules[0].to"),
        ],
        [
          "collisionValidationSuccess",
          (): boolean => collision.validation.success === false,
        ],
        ["collisionEvents", (): boolean => collision.events.length === 0],
        ["collisionResponse", (): boolean => collision.response === null],
      ]), {
        hasViolationCollisionValidation: true,
        hasViolationCollisionValidation2: true,
        collisionValidationSuccess: true,
        collisionEvents: true,
        collisionResponse: true,
      }, "body collision: detached capsule endpoint is a reachability violation, not a crash");

    // A bone entirely absent from the skeleton still reports "must exist", NOT
    // the reachability message: the two failures stay distinct.
    const absent: IAutoMovieConstraintValidation =
      AutoMovieEngineSupportValidation.validateFootSkate({
        motion: MOTION,
        skeleton: DETACHED_SKELETON,
        contacts: [{ bone: "rightFoot", start: 0, end: 1 }],
      });
    assert.deepEqual(namedFacts([
        ["absentSuccess", (): boolean => absent.success === false],
        [
          "absentViolationsV",
          (): boolean =>
            absent.success === false &&
            absent.errors.some((v: IAutoMovieConstraintViolation): boolean =>
              v.expected.includes("must exist"),
            ),
        ],
        [
          "absentViolationsV2",
          (): boolean =>
            absent.success === false &&
            !absent.errors.some((v: IAutoMovieConstraintViolation): boolean =>
              v.expected.includes("not reachable"),
            ),
        ],
      ]), { absentSuccess: true, absentViolationsV: true, absentViolationsV2: true }, "footskate: an absent bone reports must-exist, not unreachable");

    // A fully-reachable rig validates with no bone-structure violations (the
    // reachability gate never fires on a well-formed skeleton).
    const reachableSkeleton: IAutoMovieSkeleton = {
      id: "reachable",
      bones: [
        { bone: "hips", parent: null, rest: restAt(0, 1, 0), constraint: null },
        {
          bone: "leftFoot",
          parent: "hips",
          rest: restAt(0, -0.9, 0),
          constraint: null,
        },
      ],
    };
    const wellFormed: IAutoMovieConstraintValidation =
      AutoMovieEngineSupportValidation.validateFootSkate({
        motion: { ...MOTION, skeleton: reachableSkeleton.id },
        skeleton: reachableSkeleton,
        contacts: [{ bone: "leftFoot", start: 0, end: 1 }],
      });
    assert.deepEqual(wellFormed.success, true, "footskate: a reachable rig reports no bone-structure violation");
    const wellFormedBalance: IAutoMovieConstraintValidation =
      AutoMovieEngineSupportValidation.validateBalanceSupport({
        motion: { ...MOTION, skeleton: reachableSkeleton.id },
        skeleton: reachableSkeleton,
        supports: [
          { centerBone: "hips", supportBones: ["leftFoot"], start: 0, end: 1 },
        ],
      });
    assert.deepEqual(wellFormedBalance.success, true, "balance: a reachable rig reports no bone-structure violation");
  });
});

describe("AutoMovieEngineSupportValidation.validateFootSkate", (): void => {
  /**
   * `validateFootSkate` advises where a foot declared planted moves faster than
   * its window allows.
   *
   * Fixture: the hips-and-left-leg rig; the root slides 0.2 m along x over 1 s
   * (0.2 m/s), sampled at 2 Hz; the left foot is planted over [0, 1].
   *
   * Scenarios:
   *
   * 1. At a 0.05 m/s limit the slide warns (physics) at
   *    `$input.contacts[0].samples[1].leftFoot.horizontalSpeed` with overshoot
   *    0.2 - 0.05 = 0.15, while succeeding; `physicsIntent` silences it.
   * 2. At a 0.25 m/s limit it succeeds.
   * 3. An undeclared bone `rightFoot` under path `$contactPlan` is a type finding at
   *    `$contactPlan.contacts[0].bone`.
   * 4. Each reversed or empty contact interval reports its own temporal violation
   *    before the shared grid reads it.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Covers planted-foot horizontal speed, advisory overshoot, intent, rate limits and independent invalid contact findings.
   * @evidence contracts/development/testing.md#behavioral-verification Calls validateFootSkate with authored root travel on a typed leg fixture and varies the contact window, bone and allowed speed.
   * @evidence contracts/development/testing.md#independent-expectations Linear travel of 0.2 metres over one second is 0.2 metres per second. It exceeds 0.05 by 0.15 and fits 0.25. The rig and interval literals define the absent bone and malformed-window paths.
   */
  test("validateFootSkate advises where a foot declared planted moves faster than its window allows", (): void => {
    function at(x: number, y: number, z: number): IAutoMovieTransform {
      return {
        translation: { x, y, z },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
        scale: { x: 1, y: 1, z: 1 },
      };
    }
    const skeleton: IAutoMovieSkeleton = {
      id: "skeleton-1",
      bones: [
        { bone: "hips", parent: null, rest: at(0, 1, 0), constraint: null },
        {
          bone: "leftUpperLeg",
          parent: "hips",
          rest: at(0.1, -0.5, 0),
          constraint: null,
        },
        {
          bone: "leftLowerLeg",
          parent: "leftUpperLeg",
          rest: at(0, -0.4, 0),
          constraint: null,
        },
        {
          bone: "leftFoot",
          parent: "leftLowerLeg",
          rest: at(0, -0.1, 0),
          constraint: null,
        },
      ],
    };
    function key(time: number, x: number): IAutoMovieKeyframe {
      return {
        time,
        pose: { skeleton: skeleton.id, root: at(x, 0, 0), joints: [] },
        expression: null,
        easing: "linear",
        bezier: null,
      };
    }
    const motion: IAutoMovieMotion = makeMotion(
      [key(0, 0), key(0.5, 0.1), key(1, 0.2)],
      1,
    );
    function skate(limit: number, physicsIntent?: string): IAutoMovieConstraintValidation {
      return AutoMovieEngineSupportValidation.validateFootSkate({
        motion,
        skeleton,
        contacts: [
          { bone: "leftFoot", start: 0, end: 1, maxHorizontalSpeed: limit },
        ],
        sampleRate: 2,
        ...(physicsIntent === undefined ? {} : { physicsIntent }),
      });
    }

    // 1.
    const slid: IAutoMovieConstraintValidation = skate(0.05);
    assert.ok(validationHasWarning(
        "slide",
        slid,
        "physics",
        "$input.contacts[0].samples[1].leftFoot.horizontalSpeed",
      ), "slide warns");
    const first: IAutoMovieConstraintViolation | undefined =
      slid.success === true
        ? (slid.warnings ?? []).find(
            (v: IAutoMovieConstraintViolation): boolean =>
              v.path.includes("samples[1]"),
          )
        : undefined;
    assert.ok(first !== undefined &&
        first.kind === "physics" &&
        nclose(first.overshoot ?? -1, 0.15), "overshoot 0.15");
    assert.ok(validationHasNoWarnings("intent", skate(0.05, "moonwalk")), "intent");

    // 2.
    assert.deepEqual(skate(0.25).success, true, "generous limit");

    // 3.
    assert.ok(hasViolation(
        AutoMovieEngineSupportValidation.validateFootSkate({
          motion,
          skeleton,
          contacts: [
            { bone: "rightFoot", start: 0, end: 1, maxHorizontalSpeed: 0.05 },
          ],
          sampleRate: 2,
          path: "$contactPlan",
        }),
        "type",
        "$contactPlan.contacts[0].bone",
      ), "undeclared bone");
    for (const rate of [Infinity, -Infinity]) {
      const invalid: IAutoMovieConstraintValidation =
        AutoMovieEngineSupportValidation.validateFootSkate({
          motion,
          skeleton,
          contacts: [{ bone: "leftFoot", start: 0, end: 1 }],
          sampleRate: rate,
          path: "$rate",
        });
      assert.ok(hasViolation(invalid, "range", "$rate.sampleRate"), "unbounded or negative sampling is a range finding at the owner's path");
    }
    const windows: readonly (readonly [number, number])[] = [
      [1, 0],
      [1, 1],
    ];
    const invalidWindows: IAutoMovieConstraintValidation =
      AutoMovieEngineSupportValidation.validateFootSkate({
        motion,
        skeleton,
        contacts: windows.map(
          ([start, end]): IAutoMovieFootContactWindow => ({
            bone: "leftFoot",
            start,
            end,
          }),
        ),
        sampleRate: 2,
        path: "$clock",
      });
    assert.ok(violationCount(invalidWindows) === windows.length &&
        windows.every(
          (_window: readonly [number, number], index: number): boolean =>
            hasViolation(invalidWindows, "temporal", `$clock.contacts[${index}]`),
        ), "each empty or reversed contact window has exactly its own temporal finding");
  });
});

describe("AutoMovieEngineSupportValidation.validateGroundContact", (): void => {
  /**
   * `validateGroundContact` samples a clip through forward kinematics and advises
   * (warns, never fails) where a foot point sinks below the ground; malformed
   * settings fail admission.
   *
   * Fixture: hips at y = 1 over a left leg of rest offsets -0.5, -0.4 and -0.1,
   * so the foot stands on y = 0 when the root is at 0; the root dips to -0.2 at
   * 0.5 s of a 1 s clip, sampled at 4 Hz (sample 2 is the dip).
   *
   * Scenarios:
   *
   * 1. The dip warns (physics) at `$input.samples[2].leftFoot.worldPosition.y` with
   *    overshoot 0.2 while succeeding; `physicsIntent` silences it.
   * 2. A 0.02 dip inside tolerance 0.03 succeeds.
   * 3. A still clip over ground raised to 0.1, at 1 Hz with path `$motion`, warns at
   *    both samples under `$motion.samples[0]...`.
   * 4. A zero or unbounded sample rate produces a range finding at `.sampleRate`.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Covers penetration warnings, tolerance, raised ground, authored diagnostic paths and invalid sampling options.
   * @evidence contracts/development/testing.md#behavioral-verification Calls validateGroundContact on a typed leg and dip clip, then varies depth, ground level, intent and rate and tolerance settings.
   * @evidence contracts/development/testing.md#independent-expectations The neutral rest heights sum to foot y = 0, so a root dip of 0.2 places the sampled foot that far underground. A dip 0.02 fits tolerance 0.03. At 4 Hz, time 0.5 is sample two.
   */
  test("validateGroundContact samples a clip through forward kinematics and advises (warns, never fails) where a foot point sinks below the ground; malformed settings fail admission", (): void => {
    function at(x: number, y: number, z: number): IAutoMovieTransform {
      return {
        translation: { x, y, z },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
        scale: { x: 1, y: 1, z: 1 },
      };
    }
    const skeleton: IAutoMovieSkeleton = {
      id: "skeleton-1",
      bones: [
        { bone: "hips", parent: null, rest: at(0, 1, 0), constraint: null },
        {
          bone: "leftUpperLeg",
          parent: "hips",
          rest: at(0.1, -0.5, 0),
          constraint: null,
        },
        {
          bone: "leftLowerLeg",
          parent: "leftUpperLeg",
          rest: at(0, -0.4, 0),
          constraint: null,
        },
        {
          bone: "leftFoot",
          parent: "leftLowerLeg",
          rest: at(0, -0.1, 0),
          constraint: null,
        },
      ],
    };
    function key(time: number, y: number): IAutoMovieKeyframe {
      return {
        time,
        pose: { skeleton: skeleton.id, root: at(0, y, 0), joints: [] },
        expression: null,
        easing: "linear",
        bezier: null,
      };
    }
    const dipping: IAutoMovieMotion = makeMotion(
      [key(0, 0), key(0.5, -0.2), key(1, 0)],
      1,
    );

    // 1.
    const dipped: IAutoMovieConstraintValidation =
      AutoMovieEngineSupportValidation.validateGroundContact({
        motion: dipping,
        skeleton,
        sampleRate: 4,
      });
    assert.ok(validationHasWarning(
        "dip",
        dipped,
        "physics",
        "$input.samples[2].leftFoot.worldPosition.y",
      ), "dip warns");
    const mid: IAutoMovieConstraintViolation | undefined =
      dipped.success === true
        ? (dipped.warnings ?? []).find(
            (v: IAutoMovieConstraintViolation): boolean =>
              v.path.includes("samples[2]"),
          )
        : undefined;
    assert.ok(mid !== undefined &&
        mid.kind === "physics" &&
        nclose(mid.overshoot ?? -1, 0.2), "overshoot 0.2");
    assert.ok(validationHasNoWarnings(
        "intent",
        AutoMovieEngineSupportValidation.validateGroundContact({
          motion: dipping,
          skeleton,
          sampleRate: 4,
          physicsIntent: "phasing",
        }),
      ), "intent");

    // 2.
    assert.deepEqual(AutoMovieEngineSupportValidation.validateGroundContact({
        motion: makeMotion([key(0, 0), key(0.5, -0.02), key(1, 0)], 1),
        skeleton,
        footBones: ["leftFoot"],
        tolerance: 0.03,
      }).success, true, "graze");

    // 3.
    const raised: IAutoMovieConstraintValidation =
      AutoMovieEngineSupportValidation.validateGroundContact({
        motion: makeMotion([key(0, 0), key(1, 0)], 1),
        skeleton,
        footBones: ["leftFoot"],
        groundY: 0.1,
        sampleRate: 1,
        path: "$motion",
      });
    assert.ok(validationHasWarning(
        "raised",
        raised,
        "physics",
        "$motion.samples[0].leftFoot.worldPosition.y",
      ) && validationHasWarningCount("raised", raised, 2), "raised ground");

    // 4.
    const zero: IAutoMovieConstraintValidation =
      AutoMovieEngineSupportValidation.validateGroundContact({
        motion: dipping,
        skeleton,
        sampleRate: 0,
      });
    assert.ok(zero.success === false && hasViolation(zero, "range", ".sampleRate"), "rate 0");

    const unbounded: IAutoMovieConstraintValidation =
      AutoMovieEngineSupportValidation.validateGroundContact({
        motion: dipping,
        skeleton,
        sampleRate: Infinity,
      });
    assert.ok(unbounded.success === false &&
        hasViolation(unbounded, "range", ".sampleRate"), "an unbounded rate returns its range finding instead of sampling forever");
  });
});
