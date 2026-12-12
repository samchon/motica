import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { declareConstantAirborneFactor } from "../constant-airborne-factor/declareConstantAirborneFactor";
import { prepareAirborneOwnedInstant } from "../prepareAirborneOwnedInstant";
import { prepareAirborneTakeoffTrial } from "./prepareAirborneTakeoffTrial";

const IDENTITY = { x: 0, y: 0, z: 0, w: 1 };

describe("prepareAirborneTakeoffTrial", (): void => {
  const sphereInstant = prepareAirborneOwnedInstant(
    [
      [2, 0, 0],
      [0, 2, 0],
      [0, 0, 2],
    ],
    { x: 0, y: 0, z: 0 },
  );
  const sphereHistory = Object.assign(
    declareConstantAirborneFactor(() => sphereInstant, sphereInstant.factor!, { start: 0, end: 1 }),
    { native: true as const },
  );

  test("evaluates unwrapped endpoint angles, reuses matching search points, and omits Jacobian on judged pass", (): void => {
    const props = {
      history: sphereHistory,
      start: 0,
      end: 1,
      q0: IDENTITY,
      somersault: 0.5,
      twist: 0,
      integration: { relative: 1e-6, absolute: 1e-6 },
    };
    const trial = prepareAirborneTakeoffTrial(props, IDENTITY, IDENTITY);

    // Momentum L_x = 2 * pi over 1 s on moment I_xx = 2 turns +pi rad about +X (somersault = +pi, residual = 0 against target [pi, 0, 0]).
    const target = [Math.PI, 0, 0];
    const evaluation = trial.evaluate([2 * Math.PI, 0, 0], target, true);
    assert.ok(evaluation.success);
    const point = evaluation.value;
    assert.ok(Math.abs(point.end.somersault - Math.PI) <= 1e-6);
    assert.ok(Math.abs(point.r[0]!) <= 1e-6);
    assert.ok(point.jacobian !== undefined);

    // Reusing the identical local momentum on a retargeted goal keeps the same flight without re-integrating!
    const reused = trial.evaluate([2 * Math.PI, 0, 0], [0, 0, 0], true, point);
    assert.ok(reused.success);
    assert.equal(reused.value.flight, point.flight);
    assert.ok(Math.abs(reused.value.r[0]! - Math.PI) <= 1e-6);

    // Judged evaluation never reuses a search point and omits Newton's angle Jacobian while keeping flight variations.
    const judged = trial.evaluate([2 * Math.PI, 0, 0], target, true, point, undefined, true);
    assert.ok(judged.success);
    assert.notEqual(judged.value.flight, point.flight);
    assert.equal(judged.value.jacobian, undefined);

    trial.clear();
  });
});
