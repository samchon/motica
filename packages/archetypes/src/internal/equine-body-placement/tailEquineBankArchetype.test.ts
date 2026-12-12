import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieModelPart } from "@automovie/interface";

import { tailEquineBankArchetype } from "./tailEquineBankArchetype";

/**
 * A capsule bar of the given length tilted a number of degrees about x from
 * `+Y`, its lower end along its own `+Y` at `start` metres from (0, 1, -1).
 */
function bar(id: string, height: number, tilt: number = 30, start: number = 0): IAutoMovieModelPart {
  const rotation = AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 })(tilt);
  return {
    id,
    name: null,
    material: null,
    attachedBone: null,
    geometry: { type: "primitive", shape: { type: "capsule", radius: 0.04, height } },
    transform: {
      translation: AutoMovieEngineVector3.add({ x: 0, y: 1, z: -1 }, AutoMovieEngineQuaternion.rotateVector(rotation, { x: 0, y: start + height / 2, z: 0 })),
      rotation,
      scale: { x: 1, y: 1, z: 1 },
    },
  };
}

/** Three 0.2 m caudal bars on one line from the dock at (0, 1, -1). */
function tail(tilt: number): IAutoMovieModelPart[] {
  return [bar("trunk", 1), bar("tail", 0.2, tilt, 0), bar("tailMiddle", 0.2, tilt, 0.2), bar("tailTip", 0.2, tilt, 0.4)];
}

describe("tailEquineBankArchetype", (): void => {
  test("takes the lower of the dock and the last caudal bar's far end, and the bars' radius", (): void => {
    // Raised 30 degrees from vertical, the dock is lower; hung 150 degrees from it, the far end 0.6 m along the line.
    const raised = tailEquineBankArchetype(tail(30));
    assert.ok(AutoMovieEngineVector3.distance(raised.end, { x: 0, y: 1, z: -1 }) <= 1e-12);
    assert.equal(raised.radius, 0.04);
    const hung = tailEquineBankArchetype(tail(150));
    const far = { x: 0, y: 1 + 0.6 * Math.cos((5 * Math.PI) / 6), z: -1 + 0.6 * Math.sin((5 * Math.PI) / 6) };
    assert.ok(AutoMovieEngineVector3.distance(hung.end, far) <= 1e-12);
  });

  test("refuses a model without every caudal bar", (): void => {
    assert.throws((): unknown => tailEquineBankArchetype([bar("trunk", 1)]), RangeError);
    assert.throws((): unknown => tailEquineBankArchetype(tail(30).filter((part: IAutoMovieModelPart): boolean => part.id !== "tailMiddle")), RangeError);
    const ball: IAutoMovieModelPart = { ...bar("tail", 1), geometry: { type: "primitive", shape: { type: "sphere", radius: 0.1 } } };
    assert.throws((): unknown => tailEquineBankArchetype([ball, bar("tailMiddle", 1), bar("tailTip", 1)]), RangeError);
    assert.throws((): unknown => tailEquineBankArchetype([{ ...bar("tail", 1), transform: null }, bar("tailMiddle", 1), bar("tailTip", 1)]), RangeError);
  });
});
