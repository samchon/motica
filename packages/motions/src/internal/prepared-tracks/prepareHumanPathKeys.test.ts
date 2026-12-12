import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";
import { ORIGIN } from "../reference-frames/ORIGIN";
import type { IHumanPathKey } from "./IHumanPathKey";
import { prepareHumanPathKeys } from "./prepareHumanPathKeys";

test("a warned midpoint supplies the inserted path key from its original observation", (): void => {
  const warning: IAutoMovieMotionError = toHumanMotionError({
    kind: "reach", axis: "handle", value: 0.5,
    reason: "the handle is at its limit", fix: "reduce the excursion",
  }, 0.5, undefined, "warning");
  const readings: number[] = [];
  function path(t: number): IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, null> {
    readings.push(t);
    return {
      success: true,
      value: { ...ORIGIN, position: { x: 0.02 * Math.sin(Math.PI * t) ** 2, y: 0, z: 0 } },
      ...(t === 0.5 ? { warnings: [warning] } : {}),
    };
  }
  const result: ReturnType<typeof prepareHumanPathKeys> = prepareHumanPathKeys(path, [0, 1]);
  assert.ok(result.success);
  const middle: IHumanPathKey | undefined = result.value.find(
    (key: IHumanPathKey): boolean => key.time === 0.5,
  );
  assert.equal(middle?.point.x, 0.02);
  assert.deepEqual(result.warnings, [warning]);
  assert.equal(readings.filter((time: number): boolean => time === 0.5).length, 1);
});
