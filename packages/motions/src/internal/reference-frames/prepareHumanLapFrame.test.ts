import assert from "node:assert/strict";
import { test } from "vitest";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieResolvedBone,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { prepareHumanFrameReader } from "./prepareHumanFrameReader";
import type { HumanFrameAtResult } from "./HumanFrameAtResult";
import { prepareHumanLapFrame } from "./prepareHumanLapFrame";
import { prepareHumanReferenceUnderFace } from "./prepareHumanReferenceUnderFace";

const lateral = { x: 1, y: 0, z: 0 };
const up = { x: 0, y: 1, z: 0 };
const forward = { x: 0, y: 0, z: 1 };
const quarter = { x: Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 };
const body = humanFixtureBody("m-average");
const offset = 3;

function close(a: IAutoMovieVector3, b: IAutoMovieVector3, tolerance = 1e-10): void {
  assert(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < tolerance);
}

async function seated(depth: number) {
  const rig = await body;
  const initial = motionActionContext(rig, {}, { offset });
  const baseline = rig.poseResolution.resolveMap(initial.entry.pose);
  const limbs = {
    leftUpperLeg: { x: 0.15, y: 1, z: 0 },
    rightUpperLeg: { x: -0.15, y: 1, z: 0 },
    leftLowerLeg: { x: 0.15, y: 0.95, z: depth },
    rightLowerLeg: { x: -0.15, y: 0.95, z: depth },
  } as const;
  const reads: number[] = [];
  const demands: (readonly AutoMovieHumanoidBone[] | undefined)[] = [];
  const context: IAutoMovieMotionHumanActionContext = {
    ...initial,
    performer(subject) {
      if (subject !== "partner") throw new Error("missing partner");
      return {
        body: rig,
        root: (film) => ({ position: { x: film, y: 1, z: 0 }, yaw: 0 }),
        prepareBones: (requested) => {
          demands.push(requested);
          return (film) => {
            reads.push(film);
            const bones: (IAutoMovieResolvedBone | undefined)[] = [...baseline];
            for (const name of Object.keys(limbs) as (keyof typeof limbs)[]) {
              const index = AutoMovieEngineBoneIndex[name];
              const bone = baseline[index];
              assert(bone);
              const origin = limbs[name];
              bones[index] = {
                ...bone,
                worldPosition: { ...origin, x: origin.x + film },
                worldRotation: quarter,
              };
            }
            return bones;
          };
        },
      };
    },
  };
  return { context, reads, demands };
}

test("uses one delayed pose for each shuffled lap read", async (): Promise<void> => {
  const { context, reads, demands } = await seated(0.45);
  const read = prepareHumanLapFrame(context, "partner", {
    before: undefined,
    delay: 0.25,
  });
  const { thighFrontLeft, thighFrontRight } = context.body.surfaces.regions;
  const left = thighFrontLeft.point;
  const right = thighFrontRight.point;
  assert.equal(demands.length, 1);
  assert(demands[0]?.includes("leftLowerLeg"));
  assert(demands[0]?.includes("rightLowerLeg"));
  const seconds = [4, 3, 3.5, 3] as const;
  for (const second of seconds) {
    const actual: IAutoMovieRigidTransform = requireMotionValue(read(second));
    close(actual.position, {
      x: second - 0.25 + (left.x + right.x) / 2,
      y: 1 - (left.z + right.z) / 2,
      z: (left.y + right.y) / 2,
    });
    close(AutoMovieEngineQuaternion.rotateVector(actual.rotation, up), up);
    close(AutoMovieEngineQuaternion.rotateVector(actual.rotation, forward), forward);
  }
  assert.deepEqual(reads, [3.75, 2.75, 3.25, 2.75]);
});

test("refuses a lap with only a vertical thigh direction", async (): Promise<void> => {
  const { context, reads } = await seated(0);
  const read = prepareHumanLapFrame(context, "partner", {
    before: undefined,
    delay: (film) => (film - 2) / 2,
  });
  const result: ReturnType<typeof read> = read(4);
  assert.equal(result.success, false);
  const error: IAutoMovieMotionError | undefined = result.errors[0];
  assert(error);
  assert.equal(error.kind, "base");
  assert.equal(error.axis, "target.entity");
  assert.equal(error.value, "partner");
  assert.equal(error.location?.filmTime, 4);
  assert.deepEqual(reads, [3]);
});

test("a missing partner supplies no lower face at the requested second", async (): Promise<void> => {
  const read: ReturnType<typeof prepareHumanReferenceUnderFace> = prepareHumanReferenceUnderFace(
    motionActionContext(await body, {}, { offset: 3 }),
    { entity: "absent", link: "leftUpperLeg", share: 0.5 },
  );
  const result: ReturnType<typeof read> = read(0.5);
  assert.equal(result.success, false);
  assert.equal(result.value, null);
  assert.equal(result.errors[0]!.kind, "participant");
  assert.equal(result.errors[0]!.value, "absent");
  assert.equal(result.errors[0]!.location?.filmTime, 3.5);
});

test("finds the downward front of a quarter-turned thigh from one displayed bone", async (): Promise<void> => {
  const { context, reads, demands } = await seated(0.45);
  const under = prepareHumanReferenceUnderFace(context, {
    entity: "partner",
    link: "leftUpperLeg",
    share: 0.5,
  });
  assert.equal(requireMotionValue(under(0.5)), "front");
  assert.deepEqual(reads, [3.5]);
  assert.equal(demands.length, 1);
  assert.deepEqual(demands[0], ["leftUpperLeg"]);
});

test("presents the forearm ahead of the root and requires a side", async (): Promise<void> => {
  const rig = await body;
  const entry = motionActionContext(rig, {}).entry.posture;
  const base = motionActionContext(rig, {}, { posture: entry });
  const elevated = motionActionContext(rig, {}, {
    posture: { ...entry, root: { ...entry.root, y: entry.root.y + 0.3 } },
  });
  const target = { type: "place", name: "presented", side: "left" } as const;
  const low: IAutoMovieRigidTransform = requireMotionValue(prepareHumanFrameReader(base, target)().at(0));
  const high: IAutoMovieRigidTransform = requireMotionValue(prepareHumanFrameReader(elevated, target)().at(0));
  assert(low.position.z - entry.root.z > 0.1);
  close(high.position, { ...low.position, y: low.position.y + 0.3 }, 1e-7);
  for (const axis of [lateral, up, forward])
    close(
      AutoMovieEngineQuaternion.rotateVector(low.rotation, axis),
      AutoMovieEngineQuaternion.rotateVector(high.rotation, axis),
      1e-7,
    );
  const result: ReturnType<HumanFrameAtResult> =
    prepareHumanFrameReader(base, { type: "place", name: "presented" })().at(0);
  assert.equal(result.success, false);
  assert.equal(result.value, null);
  assert.equal(result.errors[0]?.axis, "target.side");
});
