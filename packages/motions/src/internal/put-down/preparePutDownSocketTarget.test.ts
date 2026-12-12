import { qclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { refuseHumanMissing } from "../human-performance-reading/refuseHumanMissing";
import { testAffordance } from "../test/motions/testAffordance";
import { readPutDownSocketTarget } from "./preparePutDownSocketTarget";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

function makeReader(prop: IAutoMovieMotionHumanProp): IAutoMovieMotionHumanPropReader {
  return {
    prop,
    frame: (): IAutoMovieRigidTransform => prop.frame,
  };
}

describe("preparePutDownSocketTarget", () => {
  test("reports both missing props in socket order at the placement instant", (): void => {
    const result: ReturnType<typeof readPutDownSocketTarget> = readPutDownSocketTarget({
      params: { prop: "mug", onto: { prop: "shelf", point: "slot", via: "base" } },
      offset: 3,
      prop: (name: string): never => { throw refuseHumanMissing("prop", name, []); },
    }, { prop: "shelf", point: "slot", via: "base" });
    assert.ok(!result.success);
    assert.equal(result.value, null);
    assert.deepEqual(result.errors.map(({ value }: IAutoMovieMotionError): IAutoMovieMotionError["value"] => value), ["shelf", "mug"]);
    for (const error of result.errors) assert.equal(error.location?.filmTime, 3);
  });

  test("returns the world destination socket directly without via, aligns source socket via onto destination socket when given, and refuses unknown socket names", () => {
    const yaw90 = AutoMovieEngineQuaternion.prepareAxisAngle({
      x: 0,
      y: 1,
      z: 0,
    })(90);
    const shelf: IAutoMovieMotionHumanProp = {
      subject: "shelf",
      frame: {
        position: { x: 1.0, y: 0.8, z: -0.5 },
        rotation: yaw90,
      },
      points: {},
      affordances: [
        testAffordance("slot", "surface", { x: 0.2, y: 0.1, z: 0 }),
      ],
    };
    const mug: IAutoMovieMotionHumanProp = {
      subject: "mug",
      frame: {
        position: { x: 0, y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
      },
      points: {},
      affordances: [
        testAffordance("base", "surface", { x: 0, y: -0.06, z: 0.04 }),
      ],
    };
    const readers: Record<string, IAutoMovieMotionHumanPropReader> = {
      shelf: makeReader(shelf),
      mug: makeReader(mug),
    };
    const context = {
      params: { prop: "mug", onto: { prop: "shelf", point: "slot" } },
      offset: 0,
      prop: (name: string): IAutoMovieMotionHumanPropReader => readers[name]!,
    };

    const direct: IAutoMovieRigidTransform = requireMotionValue(readPutDownSocketTarget(
      context,
      { prop: "shelf", point: "slot" },
    ));
    assert.ok(vclose(direct.position, { x: 1.0, y: 0.9, z: -0.7 }, 1e-9));
    assert.ok(qclose(direct.rotation, yaw90, 1e-9));

    const viaBase: IAutoMovieRigidTransform = requireMotionValue(readPutDownSocketTarget(
      context,
      { prop: "shelf", point: "slot", via: "base" },
    ));
    assert.ok(qclose(viaBase.rotation, yaw90, 1e-9));
    assert.ok(vclose(viaBase.position, { x: 0.96, y: 0.96, z: -0.7 }, 1e-9));

    const finding: ReturnType<typeof readMotionFinding> = readMotionFinding(readPutDownSocketTarget(context, {
          prop: "shelf",
          point: "slot",
          via: "missing",
    }));
    assert.deepEqual([finding.kind, finding.axis, finding.value, finding.location?.filmTime], ["affordance", "onto", "mug.missing", 0]);
  });
});
