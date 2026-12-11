import { vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";


import { prepareHumanMaterialContact } from "./prepareHumanMaterialContact";
import { toHumanMotionError } from "../../human-refusal-diagnostics/toHumanMotionError";

describe("prepareHumanMaterialContact", () => {
  const identity = { x: 0, y: 0, z: 0, w: 1 };
  const bench: IAutoMovieMotionHumanProp = {
    subject: "bench",
    frame: { position: { x: 1, y: 0.45, z: -0.5 }, rotation: identity },
    points: {},
    affordances: [
      {
        id: "seat",
        kind: "surface",
        width: 1.2,
        depth: 0.4,
        frame: {
          translation: { x: 0, y: 0.05, z: 0 },
          rotation: identity,
          scale: { x: 1, y: 1, z: 1 },
        },
        extent: null,
      },
    ],
  };

  /**
   * @evidence contracts/development/testing.md#behavioral-verification Use a live checked seat reader for two openings at different film seconds.
   * @evidence contracts/development/testing.md#independent-expectations Both readings use the same prepared seat and surface. Only the later opening has a rejected joint position.
   */
  test("retain opening findings and the realized face without rebinding a material site", (): void => {
    const error: IAutoMovieMotionError = toHumanMotionError({
      kind: "affordance", axis: "seat", value: 2,
      reason: "the seat cannot travel farther", fix: "reduce the seat travel",
    }, 2);
    const warning: IAutoMovieMotionError = {
      ...error, severity: "warning", value: 1, location: { filmTime: 1 },
      reason: "the seat has approached its travel limit",
    };
    let bindings: number = 0;
    const reads: number[] = [];
    const reader: IAutoMovieMotionHumanPropReader = {
      prop: bench,
      frame: (): IAutoMovieRigidTransform => bench.frame,
      prepareSiteResult(id: string): ReturnType<NonNullable<IAutoMovieMotionHumanPropReader["prepareSiteResult"]>> {
        assert.equal(id, "seat");
        ++bindings;
        return (t: number): IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError> => {
          reads.push(t);
          const value: IAutoMovieRigidTransform = { position: { x: t, y: 0.5, z: 0 }, rotation: identity };
          return t === 2
            ? { success: false, value, errors: [error], warnings: [warning] }
            : { success: true, value, warnings: [warning] };
        };
      },
    };
    const bind: ReturnType<typeof prepareHumanMaterialContact> = prepareHumanMaterialContact(reader, "seat");
    const early: NonNullable<ReturnType<typeof bind>> = bind(1)!;
    const accepted: ReturnType<typeof early.openingResult> = early.openingResult();
    const retained: ReturnType<typeof early.openingResult> = bind(2)!.openingResult();
    assert.ok(accepted.success);
    assert.equal(accepted.warnings?.[0], warning);
    assert.ok(!retained.success);
    assert.equal(retained.errors[0], error);
    assert.equal(retained.warnings?.[0], warning);
    assert.equal(retained.value?.outline, accepted.value.outline);
    assert.ok(retained.value !== null && vclose(retained.value.frame.position, { x: 2, y: 0.5, z: 0 }, 1e-12));
    assert.equal(bindings, 1);
    assert.deepEqual(reads, [1, 2]);
  });

  test("composes world prop frames with a surface affordance's perimeter and returns undefined for unknown sites", () => {
    const reader = {
      prop: bench,
      frame: (t: number) => ({
        position: { x: 1 + t, y: 0.45, z: -0.5 },
        rotation: identity,
      }),
    };

    assert.equal(prepareHumanMaterialContact(reader, "missing")(0), undefined);

    const readSeat = prepareHumanMaterialContact(reader, "seat");
    const site = readSeat(0.5)!;
    assert.deepEqual(site.support, {
      kind: "prop",
      subject: "bench",
      point: "seat",
    });
    assert.equal(site.opening().outline.length, 4);
    assert.ok(vclose(site.opening().frame.position, { x: 1.5, y: 0.5, z: -0.5 }, 1e-12));
    assert.ok(vclose(site.at(2.0).frame.position, { x: 3.0, y: 0.5, z: -0.5 }, 1e-12));
  });
});
