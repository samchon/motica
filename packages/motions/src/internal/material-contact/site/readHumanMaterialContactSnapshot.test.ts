import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionHumanPropReader,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { HUMAN_PERFORMANCE_PROP_MATERIAL } from "./HUMAN_PERFORMANCE_PROP_MATERIAL";
import type { IHumanPerformancePropMaterialReader } from "./IHumanPerformancePropMaterialReader";
import type { IHumanPerformancePropSnapshot } from "./IHumanPerformancePropSnapshot";
import { readHumanMaterialContactSnapshot } from "./readHumanMaterialContactSnapshot";

describe("readHumanMaterialContactSnapshot", () => {
  function at(x: number): IAutoMovieRigidTransform {
    return { position: { x, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } };
  }
  // The posed prop passes through untouched.
  const posed = {} as IAutoMovieMotionHumanPropReader.ISnapshot["posed"];
  // A reader whose frame is its second, along x; only the fields read are set.
  function reader(
    fields: Partial<IHumanPerformancePropMaterialReader>,
  ): IHumanPerformancePropMaterialReader {
    return {
      frame: (t: number): IAutoMovieRigidTransform => at(t),
      ...fields,
    } as IHumanPerformancePropMaterialReader;
  }

  test("reads the bare frame of a reader with no snapshot", () => {
    assert.deepEqual(readHumanMaterialContactSnapshot(reader({}), 2), {
      frame: at(2),
      posed: undefined,
      placed: undefined,
    });
  });

  test("reads the reader's own snapshot", () => {
    const read = readHumanMaterialContactSnapshot(
      reader({ snapshot: (t: number) => ({ frame: at(10 * t), posed }) }),
      2,
    );
    assert.deepEqual(read.frame, at(20));
    assert.equal(read.posed, posed);
    assert.equal(read.placed, undefined);
  });

  test("reads the performance's placed snapshot over the reader's own", () => {
    const placed: IHumanPerformancePropSnapshot = {
      frame: at(-1),
      posed,
      external: false,
      traveled: true,
      travel: undefined,
    };
    const read = readHumanMaterialContactSnapshot(
      reader({
        snapshot: (t: number) => ({ frame: at(10 * t), posed }),
        [HUMAN_PERFORMANCE_PROP_MATERIAL]: {
          fixed: false,
          snapshot: () => placed,
          prepareSiteResult: (): never => {
            throw new Error("A snapshot must not bind a site.");
          },
        },
      }),
      2,
    );
    assert.equal(read.frame, placed.frame);
    assert.equal(read.posed, posed);
    assert.equal(read.placed, placed);
  });
});
