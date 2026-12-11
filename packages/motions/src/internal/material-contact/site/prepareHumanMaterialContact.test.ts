import { requireMotionValue } from "../../test/motions/requireMotionValue";
import { vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieAffordance,
  IAutoMovieArchetypeError,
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

  test("distinguishes a declared face missing at opening from an optional unknown site", (): void => {
    const issue: IAutoMovieArchetypeError = {
      domain: "archetype", archetype: "bench", kind: "articulation", severity: "error",
      path: "slide", axis: "slide", value: 1, feasible: null, expected: "the seat on the rail",
      reason: "The seat left the rail.", fix: "Reduce the seat travel.",
    };
    const reader: IAutoMovieMotionHumanPropReader = {
      prop: bench,
      frame: (): IAutoMovieRigidTransform => bench.frame,
      snapshot: (t: number): IAutoMovieMotionHumanPropReader.ISnapshot => ({
        frame: bench.frame,
        posed: { affordances: t === 1 ? [] : bench.affordances! },
        diagnostics: t === 1 ? [issue] : [],
      }),
    };
    const material: ReturnType<ReturnType<typeof prepareHumanMaterialContact>> =
      prepareHumanMaterialContact(reader, "seat")(1);
    assert.ok(material !== undefined);
    const opening: ReturnType<typeof material.opening> = material.opening();
    assert.ok(!opening.success);
    assert.equal(opening.value, null);
    assert.equal(opening.errors[0]?.source, issue);
    assert.equal(opening.errors[1]?.value, "seat");
    assert.equal(opening.errors[1]?.location?.filmTime, 1);
    assert.ok(material.at(2).success);
    assert.equal(prepareHumanMaterialContact(reader, "unknown")(1), undefined);
  });

  test("follows snapshot-only articulation with its warnings and retained contact", (): void => {
    const warning: IAutoMovieArchetypeError = {
      domain: "archetype", archetype: "bench", kind: "articulation", severity: "warning",
      path: "slide", axis: "slide", value: 1, feasible: null, expected: "shorter travel",
      reason: "The seat is near the end of the rail.", fix: "Reduce the seat travel.",
    };
    const error: IAutoMovieArchetypeError = {
      ...warning, severity: "error", value: 2, reason: "The seat reached the end of the rail.",
    };
    const reads: number[] = [];
    const reader: IAutoMovieMotionHumanPropReader = {
      prop: bench,
      frame: (): IAutoMovieRigidTransform => bench.frame,
      snapshot(t: number): IAutoMovieMotionHumanPropReader.ISnapshot {
        reads.push(t);
        const seat: IAutoMovieAffordance = bench.affordances![0]!;
        return {
          frame: bench.frame,
          posed: { affordances: [{
            ...seat,
            frame: { ...seat.frame, translation: { x: Math.min(t, 1.5), y: 0.05, z: 0 } },
          }] },
          diagnostics: t === 1 ? [warning] : [warning, error],
        };
      },
    };
    const material: NonNullable<ReturnType<ReturnType<typeof prepareHumanMaterialContact>>> =
      prepareHumanMaterialContact(reader, "seat")(1)!;
    const opening: ReturnType<typeof material.opening> = material.opening();
    assert.ok(opening.success);
    assert.equal(opening.warnings?.[0]!.source, warning);
    assert.equal(opening.value.frame.position.x, 2);
    const stopped: ReturnType<typeof material.at> = material.at(2);
    assert.ok(!stopped.success);
    assert.equal(stopped.errors[0]!.source, error);
    assert.equal(stopped.errors[0]!.location?.filmTime, 2);
    assert.equal(stopped.warnings?.length, 1);
    assert.equal(stopped.value?.frame.position.x, 2.5);
    assert.equal(stopped.value?.outline, opening.value.outline);
    assert.deepEqual(reads, [1, 2]);
  });

  /**
   * The seat approaches its limit at one second and is refused at two.
   * Both openings share the prepared perimeter and retain the displayed frame.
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
      prepareSite(id: string): ReturnType<NonNullable<IAutoMovieMotionHumanPropReader["prepareSite"]>> {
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
    const accepted: ReturnType<typeof early.opening> = early.opening();
    const retained: ReturnType<typeof early.opening> = bind(2)!.opening();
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
    const opening: NonNullable<ReturnType<typeof site.opening>["value"]> = requireMotionValue(site.opening());
    assert.equal(opening.outline.length, 4);
    assert.ok(vclose(opening.frame.position, { x: 1.5, y: 0.5, z: -0.5 }, 1e-12));
    assert.ok(vclose(requireMotionValue(site.at(2.0)).frame.position, { x: 3.0, y: 0.5, z: -0.5 }, 1e-12));
  });
});
