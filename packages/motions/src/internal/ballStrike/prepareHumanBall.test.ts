import { requireMotionValue } from "../test/motions/requireMotionValue";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { nclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { testAffordance } from "../test/motions/testAffordance";
import { prepareHumanBall } from "./prepareHumanBall";

const IDENTITY: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };

describe("prepareHumanBall", () => {
  test("admits the ball's grip once and reads its world centre and radius over time", () => {
    const grip: IAutoMovieAffordance = testAffordance("grip", "handle", { x: 0, y: 0.11, z: 0 }, IDENTITY, {
      aperture: 0.22,
    });
    let propReads: number = 0;
    const reader: IAutoMovieMotionHumanPropReader = {
      get prop(): IAutoMovieMotionHumanProp {
        ++propReads;
        return {
          subject: "ball",
          frame: { position: { x: 0, y: 0, z: 0 }, rotation: IDENTITY },
          points: {},
          affordances: [grip],
        };
      },
      frame: (t: number): IAutoMovieRigidTransform => ({
        position: { x: t, y: 0, z: 2 * t },
        rotation: AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 0, z: 1 })(
          t === 0 ? 0 : 90,
        ),
      }),
    };

    const { read }: NonNullable<ReturnType<typeof prepareHumanBall>["value"]> =
      requireMotionValue(prepareHumanBall({ subject: "player", offset: 0 }, reader, "ball"));
    assert.equal(propReads, 1);
    const at0: NonNullable<ReturnType<typeof read>["value"]> = requireMotionValue(read(0));
    assert.ok(nclose(at0.radius, 0.11, 1e-12));
    assert.ok(vclose(at0.centre, { x: 0, y: 0.11, z: 0 }, 1e-12));

    // At t = 1, 90 deg about +Z maps local (0, 0.11, 0) to (-0.11, 0, 0).
    const at1: NonNullable<ReturnType<typeof read>["value"]> = requireMotionValue(read(1));
    assert.ok(nclose(at1.radius, 0.11, 1e-12));
    assert.ok(vclose(at1.centre, { x: 0.89, y: 0, z: 2 }, 1e-12));
    assert.equal(propReads, 1);
  });

  test("refuses a prop without a grip affordance or positive aperture", () => {
    const reader: IAutoMovieMotionHumanPropReader = {
        prop: {
          subject: "brick",
          frame: { position: { x: 0, y: 0, z: 0 }, rotation: IDENTITY },
          points: {},
          affordances: [testAffordance("top", "surface", { x: 0, y: 0, z: 0 })],
        },
        frame: (): IAutoMovieRigidTransform => ({ position: { x: 0, y: 0, z: 0 }, rotation: IDENTITY }),
    };
    const result: ReturnType<typeof prepareHumanBall> = prepareHumanBall({ subject: "player", offset: 0 }, reader, "ball");
    const finding: ReturnType<typeof readMotionFinding> = readMotionFinding(result);
    assert.equal(result.value, null);
    assert.deepEqual([finding.kind, finding.axis, finding.value], ["affordance", "ball", "brick"]);
  });
});
