import { requireMotionValue } from "../test/motions/requireMotionValue";
import type { IAutoMovieRigidTransform } from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { AutoMovieMotionHumanObject } from "../../perform/AutoMovieMotionHumanObject";
import { prepareHumanFrameReader } from "./prepareHumanFrameReader";
import type { HumanFrameAtResult } from "./HumanFrameAtResult";

function close(a: IAutoMovieVector3, b: IAutoMovieVector3): void {
  assert(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < 1e-10);
}

test("places the quarter point on a moving circular aperture and faces it outward", async (): Promise<void> => {
  const body = await humanFixtureBody("m-average");
  const opening: IAutoMovieAffordance = {
    id: "opening",
    kind: "circular-aperture",
    radius: 0.25,
    extent: null,
    frame: {
      translation: { x: 0, y: 2, z: 0 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
      scale: { x: 1, y: 1, z: 1 },
    },
  };
  const hoop = AutoMovieMotionHumanObject.prop(
    "hoop",
    { affordances: [opening] },
    { at: { x: 4, y: 0, z: 0 }, yaw: 0 },
    (film) => ({ at: { x: film, y: 0, z: 0 }, yaw: 90 * (film - 4) }),
  );
  const context = motionActionContext(body, {}, { offset: 4, props: [hoop] });
  const of = { type: "site", entity: "hoop", site: "opening" } as const;
  const ring = prepareHumanFrameReader(context, { type: "ring", of, share: 0.25 })();
  const diagonal = Math.SQRT1_2;
  for (const [time, position, direction] of [
    [1, { x: 5.25, y: 2, z: 0 }, { x: 1, y: 0, z: 0 }],
    [0, { x: 4, y: 2, z: 0.25 }, { x: 0, y: 0, z: 1 }],
    [0.5, { x: 4.5 + diagonal / 4, y: 2, z: diagonal / 4 }, { x: diagonal, y: 0, z: diagonal }],
  ] as const) {
    const sample: IAutoMovieRigidTransform = requireMotionValue(ring.at(time));
    close(sample.position, position);
    close(AutoMovieEngineQuaternion.rotateVector(sample.rotation, { x: 0, y: 1, z: 0 }), direction);
  }
  const refused: ReturnType<HumanFrameAtResult> =
    prepareHumanFrameReader(context, { type: "ring", of, share: 1.1 })().at(0);
  assert.equal(refused.success, false);
  assert.equal(refused.value, null);
  assert.equal(refused.errors[0]?.axis, "target.share");
});
