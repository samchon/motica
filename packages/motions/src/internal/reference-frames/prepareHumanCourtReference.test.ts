import { requireMotionValue } from "../test/motions/requireMotionValue";
import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineBoneIndex } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanProp,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { prepareHumanFrameReader } from "./prepareHumanFrameReader";
import { readHumanPropReferenceConditions } from "./readHumanPropReferenceConditions";
import type { HumanFrameAtResult } from "./HumanFrameAtResult";

const origin = { x: 0, y: 0, z: 0 };
const identity = { x: 0, y: 0, z: 0, w: 1 };
const frame = { position: origin, rotation: identity };
const body = humanFixtureBody("m-average");

function close(a: IAutoMovieVector3, b: IAutoMovieVector3): void {
  assert(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < 1e-12);
}

test("looks at the ball's actual film custody, sphere and named grip", (): void => {
  const ball: IAutoMovieMotionHumanProp = {
    subject: "ball",
    frame,
    points: {},
    affordances: [{
      id: "grip",
      kind: "handle",
      symmetry: "round",
      frame: { translation: origin, rotation: identity, scale: { x: 1, y: 1, z: 1 } },
      extent: null,
    }],
    shapes: [{
      kind: "sphere",
      id: "ball",
      material: "rubber",
      radius: 0.12,
      transform: frame,
    }],
  };
  const reads: number[] = [];
  const context = {
    offset: 3,
    subject: "receiver",
    entry: { holds: { left: "ball" } },
    prop: () => ({
      prop: ball,
      frame: () => frame,
      holderAt: (film: number) => {
        reads.push(film);
        return film < 3.25
          ? { side: "right", subject: "partner" } as const
          : film < 3.75
            ? { side: "left", subject: "receiver" } as const
            : undefined;
      },
    }),
  };
  const query = { prop: "ball", ball: true, sites: ["grip"] };
  assert(!readHumanPropReferenceConditions(context, { ...query, time: 0 }));
  assert(readHumanPropReferenceConditions(context, { ...query, time: 0.25 }));
  assert(!readHumanPropReferenceConditions(context, { ...query, time: 0.5, sites: ["absent"] }));
  assert(!readHumanPropReferenceConditions(context, { ...query, time: 0.75 }));
  assert.deepEqual(reads, [3, 3.25, 3.5, 3.75]);
  const fallback = {
    ...context,
    prop: () => ({ prop: ball, frame: () => frame }),
  };
  assert(readHumanPropReferenceConditions(fallback, { ...query, time: 0 }));
  assert(!readHumanPropReferenceConditions({ ...fallback, entry: { holds: {} } }, { ...query, time: 0 }));
});

test("locates the independently sized inside rim and rejects an unsized ring", async (): Promise<void> => {
  const context = motionActionContext(await body, {}, {});
  const centre = { x: 1, y: 3.041, z: 2 };
  const of = { type: "world", transform: { position: centre, rotation: identity } } as const;
  const ring = prepareHumanFrameReader(context, { type: "ring", share: 0.25, radius: 0.225, of })();
  const point: IAutoMovieVector3 = requireMotionValue(ring.at(0)).position;
  close(point, { x: 1, y: 3.041, z: 2.225 });
  const planar = Math.hypot(point.x - centre.x, point.z - centre.z);
  const pipe = Math.hypot(planar - 0.234, point.y - centre.y);
  assert(Math.abs(pipe - 0.009) < 1e-12);
  const refused: ReturnType<HumanFrameAtResult> =
    prepareHumanFrameReader(context, { type: "ring", share: 0, of })().at(0);
  assert.equal(refused.success, false);
  assert.equal(refused.value, null);
  assert.equal(refused.errors[0]?.axis, "target.radius");
});

test("the named shoulder follows the raised upper-arm origin and requires its side", async (): Promise<void> => {
  const rig = await body;
  const context = motionActionContext(rig, {}, {});
  const initial = context.entry.posture;
  const raised = { ...initial, root: { ...initial.root, y: initial.root.y + 0.3 } };
  const bones = rig.poseResolution.resolveMap(context.entry.pose);
  const upperArm = bones[AutoMovieEngineBoneIndex.rightUpperArm];
  assert(upperArm);
  const read = prepareHumanFrameReader(context, {
    type: "place", name: "shoulder", side: "right",
  })(() => raised);
  close(requireMotionValue(read.at(0)).position, { ...upperArm.worldPosition, y: upperArm.worldPosition.y + 0.3 });
  const refused: ReturnType<HumanFrameAtResult> =
    prepareHumanFrameReader(context, { type: "place", name: "shoulder" })().at(0);
  assert.equal(refused.success, false);
  assert.equal(refused.value, null);
  assert.equal(refused.errors[0]?.axis, "target.side");
});
