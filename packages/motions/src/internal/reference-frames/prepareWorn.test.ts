import { requireMotionValue } from "../test/motions/requireMotionValue";
import assert from "node:assert/strict";
import { test } from "vitest";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieResolvedBone,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";
import { motionActionContext } from "../test/motions/motionActionContext";
import { AutoMovieMotionHumanPosture } from "../../posture/AutoMovieMotionHumanPosture";
import { prepareHumanFrameReader } from "./prepareHumanFrameReader";
import type { HumanFrameAtResult } from "./HumanFrameAtResult";

const zero = { x: 0, y: 0, z: 0 };
const up = { x: 0, y: 1, z: 0 };
const forward = { x: 0, y: 0, z: 1 };
const left = { x: 1, y: 0, z: 0 };
const right = { x: -1, y: 0, z: 0 };
const half = Math.SQRT1_2;
const yaw = { x: 0, y: half, z: 0, w: half };
const wear: IAutoMovieRigidTransform = {
  position: { x: 0.03, y: -0.05, z: 0.08 },
  rotation: { x: 0, y: 0, z: half, w: half },
};
const plain: IAutoMovieMotionHumanProp = {
  subject: "glove",
  frame: { position: zero, rotation: yaw },
  points: {},
};
const glove: IAutoMovieMotionHumanProp = {
  ...plain,
  worn: { subject: "actor", bone: "rightHand", offset: wear },
};
const target = { type: "worn", prop: "glove" } as const;
const rotate = AutoMovieEngineQuaternion.rotateVector;
const body = humanFixtureBody("m-average");

test("retains checked site findings when a worn pocket moves out of reach", async (): Promise<void> => {
  const base: IAutoMovieMotionHumanActionContext = await acting();
  const error: IAutoMovieMotionError = toHumanMotionError({
    kind: "reach",
    axis: "pocket",
    value: "glove",
    reason: "the pocket is beyond the limit",
    fix: "move the glove closer",
  }, 2.75);
  const warning: IAutoMovieMotionError = { ...error, severity: "warning", reason: "the pocket is at the limit" };
  const reader: IAutoMovieMotionHumanPropReader = {
    prop: glove,
    frame: (): IAutoMovieRigidTransform => plain.frame,
    prepareSite: () => (film: number): ReturnType<ReturnType<NonNullable<IAutoMovieMotionHumanPropReader["prepareSite"]>>> => film < 2.5
      ? { success: true, value: plain.frame, warnings: [warning] }
      : { success: false, value: plain.frame, errors: [error], warnings: [warning] },
  };
  const pocket: ReturnType<ReturnType<typeof prepareHumanFrameReader>> =
    prepareHumanFrameReader({ ...base, prop: () => reader }, { ...target, site: "pocket" })();
  const found: ReturnType<HumanFrameAtResult> = pocket.at(0.25);
  assert.equal(found.success, true);
  assert.deepEqual(found.warnings, [warning]);
  const absent: ReturnType<HumanFrameAtResult> = pocket.at(0.75);
  assert.equal(absent.success, false);
  assert.equal(absent.value, null);
  assert.deepEqual(absent.errors, [error]);
  assert.deepEqual(absent.warnings, [warning]);
});

function close(a: IAutoMovieVector3, b: IAutoMovieVector3): void {
  assert(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < 1e-9);
}

function translateOn(
  resolved: IAutoMovieResolvedBone,
  local: IAutoMovieVector3,
): IAutoMovieVector3 {
  const point = rotate(resolved.worldRotation, local);
  return {
    x: resolved.worldPosition.x + point.x,
    y: resolved.worldPosition.y + point.y,
    z: resolved.worldPosition.z + point.z,
  };
}

async function acting() {
  const rig = await body;
  return motionActionContext(rig, {}, { subject: "actor", offset: 2 });
}

test("keeps the translated pocket on the displayed hand on shuffled reads", async (): Promise<void> => {
  const base = await acting();
  const neutral = base.entry.posture;
  const raised = {
    ...neutral,
    joints: {
      ...neutral.joints,
      rightUpperArm: [70, 20, 0] as const,
      rightLowerArm: [60, 0, 0] as const,
    },
  };
  function posture(t: number) {
    return t >= 0.5 ? raised : neutral;
  }
  const filmReads: number[] = [];
  const siteReads: number[] = [];
  let sites = 0;
  const context: IAutoMovieMotionHumanActionContext = {
    ...base,
    prop: () => ({
      prop: glove,
      frame(film) {
        filmReads.push(film);
        return { position: { x: film, y: 4, z: -2 }, rotation: yaw };
      },
      prepareSite(name: string): ReturnType<NonNullable<IAutoMovieMotionHumanPropReader["prepareSite"]>> {
        assert.equal(name, "pocket");
        ++sites;
        return (film: number): ReturnType<ReturnType<NonNullable<IAutoMovieMotionHumanPropReader["prepareSite"]>>> => {
          siteReads.push(film);
          return { success: true, value: {
            position: { x: film + 0.04, y: 4.02, z: -2.1 },
            rotation: { x: 0.5, y: 0.5, z: -0.5, w: 0.5 },
          } };
        };
      },
    }),
  };
  const pocket = prepareHumanFrameReader(context, { ...target, site: "pocket" })(posture);
  const origin = prepareHumanFrameReader(context, target)(posture);
  const display = AutoMovieMotionHumanPosture.prepareDisplay(base.body);
  for (const second of [0.75, 0.25, 0.75]) {
    const bones = base.body.poseResolution.resolveMap(display(posture(second)));
    const hand = bones[AutoMovieEngineBoneIndex.rightHand];
    assert(hand);
    const worn: IAutoMovieRigidTransform = requireMotionValue(pocket.at(second));
    close(worn.position, translateOn(hand, { x: 0.01, y: 0.05, z: 0.12 }));
    close(rotate(worn.rotation, up), rotate(hand.worldRotation, forward));
    close(rotate(worn.rotation, forward), rotate(hand.worldRotation, left));
    const centre: IAutoMovieRigidTransform = requireMotionValue(origin.at(second));
    close(centre.position, translateOn(hand, wear.position));
    close(rotate(centre.rotation, up), rotate(hand.worldRotation, right));
  }
  assert.deepEqual(filmReads, [2.75, 2.25, 2.75]);
  assert.deepEqual(siteReads, filmReads);
  assert.equal(sites, 1);
});

test("wears the shield on the delayed captured partner rather than the actor", async (): Promise<void> => {
  const base = await acting();
  const index = AutoMovieEngineBoneIndex.leftLowerArm;
  const entry = base.body.poseResolution.resolveMap(base.entry.pose)[index];
  assert(entry);
  const seconds: number[] = [];
  const context: IAutoMovieMotionHumanActionContext = {
    ...base,
    performer(subject) {
      assert.equal(subject, "partner");
      return {
        body: base.body,
        root: () => ({ position: zero, yaw: 90 }),
        prepareBones: () => (film) => {
          seconds.push(film);
          const bones: (IAutoMovieResolvedBone | undefined)[] = [];
          bones[index] = {
            ...entry,
            worldPosition: { x: film, y: 1.5, z: -1 },
            worldRotation: yaw,
          };
          return bones;
        },
      };
    },
    prop: () => ({
      prop: {
        ...plain, subject: "shield",
        worn: { subject: "partner", bone: "leftLowerArm", offset: wear },
      },
      frame: () => plain.frame,
    }),
  };
  const shield = prepareHumanFrameReader(context, { type: "worn", prop: "shield" }, 1.25)();
  for (const [second, x] of [[0.75, 1.58], [0.25, 1.08], [0.75, 1.58]] as const) {
    const worn: IAutoMovieRigidTransform = requireMotionValue(shield.at(second));
    close(worn.position, { x, y: 1.45, z: -1.03 });
    close(rotate(worn.rotation, up), forward);
    close(rotate(worn.rotation, forward), left);
  }
  assert.deepEqual(seconds, [1.5, 1, 1.5]);
});

test("refuses competing film-time custody, missing wear and unnamed sites", async (): Promise<void> => {
  const base = await acting();
  const reader: IAutoMovieMotionHumanPropReader = {
    prop: glove,
    frame: () => plain.frame,
    holderAt: (film) => film === 2.5 ? { subject: "actor", side: "right" } : undefined,
    mountAt: (film) => film === 2.75 ? { prop: "rack", point: "hook" } : undefined,
  };
  const hand = base.body.poseResolution.resolveMap(base.entry.pose)[AutoMovieEngineBoneIndex.rightHand];
  assert(hand);
  const keep = prepareHumanFrameReader({ ...base, prop: () => reader }, target)();
  close(requireMotionValue(keep.at(0.25)).position, translateOn(hand, wear.position));
  for (const second of [0.5, 0.75]) {
    const refused: ReturnType<HumanFrameAtResult> = keep.at(second);
    assert.equal(refused.success, false);
    assert.equal(refused.value, null);
    assert.equal(refused.errors[0]?.kind, "participant");
    assert.equal(refused.errors[0]?.axis, "target.prop");
    assert.equal(refused.errors[0]?.value, "glove");
    assert.equal(refused.errors[0]?.location?.filmTime, 2 + second);
  }
  const removed = prepareHumanFrameReader({
    ...base, prop: () => ({ ...reader, prop: plain }),
  }, target)();
  const missing = prepareHumanFrameReader({ ...base, prop: () => reader }, {
    ...target, site: "missing",
  })();
  const absent: ReturnType<HumanFrameAtResult> = removed.at(0.25);
  assert.equal(absent.success, false);
  assert.equal(absent.value, null);
  assert.equal(absent.errors[0]?.kind, "participant");
  assert.equal(absent.errors[0]?.axis, "target.prop");
  const unnamed: ReturnType<HumanFrameAtResult> = missing.at(0.25);
  assert.equal(unnamed.success, false);
  assert.equal(unnamed.value, null);
  assert.equal(unnamed.errors[0]?.kind, "affordance");
  assert.equal(unnamed.errors[0]?.axis, "target.site");
  assert.equal(unnamed.errors[0]?.value, "missing");
});
