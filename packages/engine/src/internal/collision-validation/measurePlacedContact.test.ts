import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMoviePlacedContact, IAutoMovieQuaternion, IAutoMovieRigidTransform } from "@automovie/interface";

import { measurePlacedContact } from "./measurePlacedContact";

const identity = { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } };

describe("measurePlacedContact", (): void => {
  test("leaves an absent sample unsupported", (): void => {
    const result = measurePlacedContact({ kind: "support", path: "$", maxGap: 1, maxSlip: 1 });
    assert.ok(!result.success);
    assert.deepEqual(result.value, { type: "unsupported" });
    assert.deepEqual(result.errors.map(({ kind, path }) => [kind, path]), [["coverage", "$.sample"]]);
  });

  test("routes a support and a grip to their own measurement", (): void => {
    const support = measurePlacedContact({
      kind: "support",
      path: "$",
      maxGap: 1,
      maxSlip: 1,
      sample: { point: { x: 0, y: 0.5, z: 0 }, frame: identity, anchor: { x: 0, y: 0, z: 0 } },
    });
    assert.ok(support.success && support.value.type === "measured" && support.value.kind === "support" && support.value.gap === 0.5);
    const grip = measurePlacedContact({
      kind: "grip",
      path: "$",
      maxDistance: 1,
      maxAngle: 1,
      sample: { hand: identity, prop: { ...identity, position: { x: 0, y: 0, z: 0.25 } }, expected: identity },
    });
    assert.ok(grip.success && grip.value.type === "measured" && grip.value.kind === "grip" && grip.value.distance === 0.25);
  });

  test("measures contact in the current moving frame", (): void => {
    /** A check of one support contact. */
    type ISupportCheck = Extract<
      IAutoMoviePlacedContact.IProps,
      { kind: "support" }
    >;

    /** A check of one grip contact. */
    type IGripCheck = Extract<IAutoMoviePlacedContact.IProps, { kind: "grip" }>;

    const IDENTITY: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };

    const QUARTER_TURN: IAutoMovieQuaternion = {
      x: 0,
      y: 0,
      z: Math.SQRT1_2,
      w: Math.SQRT1_2,
    };

    const CARRIER: IAutoMovieRigidTransform = {
      position: { x: 10, y: 2, z: 4 },
      rotation: QUARTER_TURN,
    };

    const support: ISupportCheck = {
      kind: "support",
      path: "actors.rook.support",
      maxGap: 0.05,
      maxSlip: 0.1,
    };
    const supportSample: IAutoMoviePlacedContact.ISupportSample = {
      point: { x: 10, y: 4, z: 5 },
      frame: CARRIER,
      anchor: { x: 2, y: 0, z: 1 },
    };
    const resting = measurePlacedContact({
      ...support,
      sample: {
        point: supportSample.anchor,
        frame: { position: { x: 0, y: 0, z: 0 }, rotation: IDENTITY },
        anchor: supportSample.anchor,
      },
    });
    const carried = measurePlacedContact({
      ...support,
      sample: supportSample,
    });
    const rolling = measurePlacedContact({
      ...support,
      sample: {
        ...supportSample,
        point: { x: 10, y: 4.5, z: 5 },
        anchor: { x: 2.5, y: 0, z: 1 },
      },
    });
    assert.equal(
      (() =>
        [resting, carried, rolling].every(
          (result) =>
            result.success &&
            result.value.type === "measured" && result.value.kind === "support" &&
            nclose(result.value.gap, 0) &&
            nclose(result.value.slip, 0) &&
            result.value.violations.length === 0,
        ))(),
      true,
      "moving deck and active rolling point preserve contact",
    );

    const drifting = measurePlacedContact({
      ...support,
      sample: { ...supportSample, point: { x: 9.875, y: 4.25, z: 5 } },
    });
    assert.equal(
      (() =>
        drifting.success &&
        drifting.value.type === "measured" && drifting.value.kind === "support" &&
        nclose(drifting.value.gap, 0.125) &&
        nclose(drifting.value.slip, 0.25) &&
        drifting.value.violations.length === 2 &&
        drifting.value.violations.some(
          ({ path }) => path === "actors.rook.support.value.gap",
        ) &&
        drifting.value.violations.some(
          ({ path }) => path === "actors.rook.support.value.slip",
        ))(),
      true,
      "lift and tangential drift have independent metre findings",
    );

    const penetrating = measurePlacedContact({
      ...support,
      sample: { ...supportSample, point: { x: 10.125, y: 4, z: 5 } },
    });
    assert.equal(
      (() =>
        penetrating.success &&
        penetrating.value.type === "measured" && penetrating.value.kind === "support" &&
        nclose(penetrating.value.gap, -0.125) &&
        nclose(penetrating.value.slip, 0) &&
        penetrating.value.violations.length === 1 &&
        penetrating.value.violations[0]?.path === "actors.rook.support.value.gap")(),
      true,
      "penetration has negative normal gap and no slip",
    );

    const grip: IGripCheck = {
      kind: "grip",
      path: "props.lantern.grip",
      maxDistance: 0.05,
      maxAngle: 0.1,
    };
    const gripSample: IAutoMoviePlacedContact.IGripSample = {
      hand: CARRIER,
      prop: { position: { x: 10, y: 2.25, z: 4 }, rotation: QUARTER_TURN },
      expected: { position: { x: 0.25, y: 0, z: 0 }, rotation: IDENTITY },
    };
    const firm = measurePlacedContact({
      ...grip,
      sample: gripSample,
    });
    const intentionalTurn = measurePlacedContact({
      ...grip,
      sample: {
        ...gripSample,
        prop: { ...gripSample.prop, rotation: IDENTITY },
        expected: {
          ...gripSample.expected,
          rotation: { x: 0, y: 0, z: -Math.SQRT1_2, w: Math.SQRT1_2 },
        },
      },
    });
    assert.equal(
      (() =>
        [firm, intentionalTurn].every(
          (result) =>
            result.success &&
            result.value.type === "measured" && result.value.kind === "grip" &&
            nclose(result.value.distance, 0) &&
            nclose(result.value.angle, 0) &&
            result.value.violations.length === 0,
        ))(),
      true,
      "grip tracks the hand and honors declared in-hand turn",
    );

    const loose = measurePlacedContact({
      ...grip,
      sample: {
        ...gripSample,
        prop: { position: { x: 10, y: 2.5, z: 4 }, rotation: IDENTITY },
      },
    });
    assert.equal(
      (() =>
        loose.success &&
        loose.value.type === "measured" && loose.value.kind === "grip" &&
        nclose(loose.value.distance, 0.25) &&
        nclose(loose.value.angle, Math.PI / 2) &&
        loose.value.violations.length === 2 &&
        loose.value.violations.some(
          ({ path }) => path === "props.lantern.grip.value.distance",
        ) &&
        loose.value.violations.some(({ path }) => path === "props.lantern.grip.value.angle"))(),
      true,
      "grip distance and angular failures are both observable",
    );

    const malformed = measurePlacedContact({
      ...support,
      maxGap: -1,
      sample: {
        ...supportSample,
        frame: { ...CARRIER, rotation: { ...IDENTITY, w: 0 } },
      },
    });
    assert.equal(
      (() =>
        (() => { const absent = measurePlacedContact(support); return absent.success ? null : absent.value.type; })() ===
          "unsupported" &&
        !malformed.success &&
        malformed.value.type === "invalid" &&
        malformed.errors.length === 2 &&
        malformed.errors.some(
          ({ path }) => path === "actors.rook.support.frame.rotation",
        ) &&
        malformed.errors.some(
          ({ path }) => path === "actors.rook.support.maxGap",
        ))(),
      true,
      "missing sample and malformed support have different outcomes",
    );
  });
});
