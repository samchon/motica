import type { IAutoMovieRigidTransform } from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineMotionFrame,
  AutoMovieEngineQuaternion,
} from "@automovie/engine";
import type {
  IAutoMovieMotionFrameSample,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { motionActionContext } from "../test/motions/motionActionContext";
import { preparedMotion } from "../test/motions/preparedMotion";
import { prepareHumanFrameReader } from "./prepareHumanFrameReader";
import { prepareRelativeReferenceFrame } from "./prepareRelativeReferenceFrame";
import type { HumanFrameAtResult } from "./HumanFrameAtResult";

const body = humanFixtureBody("m-average");
const up = { x: 0, y: 1, z: 0 };
const forward = { x: 0, y: 0, z: 1 };
const horizontal = { x: 1, y: 0, z: 0 };
const still = { x: 0, y: 0, z: 0 };
const omega = (40 * Math.PI) / 180;
const yaw = AutoMovieEngineQuaternion.prepareAxisAngle(up);
const rotate = AutoMovieEngineQuaternion.rotateVector;

function close(a: IAutoMovieVector3, b: IAutoMovieVector3, tolerance = 1e-11): void {
  assert(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) <= tolerance);
}

async function circle() {
  const base = motionActionContext(await body, {}, { offset: 4 });
  const entry = base.entry.posture;
  const frameReads: number[] = [];
  const postureReads: number[] = [];
  const at = (t: number): IAutoMovieMotionHumanPosture => ({
    ...entry,
    root: { x: Math.cos(2 * t), y: entry.root.y, z: Math.sin(2 * t) },
    yaw: 40 * t,
  });
  const posture = (t: number): IAutoMovieMotionHumanPosture => {
    postureReads.push(t);
    return at(t);
  };
  const context: IAutoMovieMotionHumanActionContext = {
    ...base,
    carrier: {
      name: "circle",
      posture,
      frame(t): IAutoMovieMotionFrameSample {
        frameReads.push(t);
        const current = at(t);
        return {
          transform: { position: current.root, rotation: yaw(current.yaw) },
          velocity: { x: -2 * Math.sin(2 * t), y: 0, z: 2 * Math.cos(2 * t) },
          acceleration: { x: -4 * Math.cos(2 * t), y: 0, z: -4 * Math.sin(2 * t) },
          angularVelocity: { x: 0, y: omega, z: 0 },
        };
      },
    },
    beneath: [preparedMotion.part({
      tracks: [{
        type: "posture",
        name: "circle",
        slot: 0,
        over: false,
        channels: ["root"],
        driven: ["root"],
        start: 0,
        end: 2,
        read: posture,
      }],
    })],
  };
  return { base, context, frameReads, postureReads, at };
}

test("uses one exact carrier sample at each action second without reading the posture", async (): Promise<void> => {
  const { context, frameReads, postureReads } = await circle();
  const root = prepareHumanFrameReader(context, { type: "root" }, 0.2)();
  assert.deepEqual(frameReads, []);
  const samples = [1, 0.25, 0.75, 0.25];
  for (const t of samples) {
    const shown: IAutoMovieMotionFrameSample = requireMotionValue(root.sample(t));
    const x = Math.cos(2 * t);
    const z = Math.sin(2 * t);
    close(shown.transform.position, { x, y: context.entry.posture.root.y, z });
    close(rotate(shown.transform.rotation, forward), {
      x: Math.sin(omega * t), y: 0, z: Math.cos(omega * t),
    });
    close(shown.velocity, { x: -2 * z, y: 0, z: 2 * x });
    close(shown.acceleration, { x: -4 * x, y: 0, z: -4 * z });
    close(shown.angularVelocity, { x: 0, y: omega, z: 0 });
  }
  assert.deepEqual(frameReads, samples);
  assert.deepEqual(postureReads, []);
});

test("uses the centre-first stencil for a live surface even above an analytic carrier", async (): Promise<void> => {
  const { context, frameReads, at } = await circle();
  const aimReads: number[] = [];
  let bindings = 0;
  const surface = prepareHumanFrameReader({
    ...context,
    prepareAim() {
      ++bindings;
      return (film) => {
        aimReads.push(film);
        return { success: true, value: { point: at(film - context.offset).root, normal: up } };
      };
    },
  }, {
    type: "surfacePatch",
    of: { kind: "point", frame: "world", at: context.entry.posture.root },
    placement: { type: "offset", up: 0, out: 0 },
  })();
  assert.deepEqual(aimReads, []);
  const h = AutoMovieEngineMotionFrame.STEP;
  const samples = [0.75, 0.25];
  for (const t of samples) {
    const shown: IAutoMovieMotionFrameSample = requireMotionValue(surface.sample(t));
    const x = Math.cos(2 * t);
    const z = Math.sin(2 * t);
    close(shown.transform.position, { x, y: context.entry.posture.root.y, z });
    close(shown.velocity, { x: -2 * z, y: 0, z: 2 * x }, 8 * h ** 2);
    close(shown.acceleration, { x: -4 * x, y: 0, z: -4 * z }, 16 * h ** 2);
    close(shown.angularVelocity, still);
  }
  assert.equal(bindings, 1);
  assert.deepEqual(frameReads, []);
  assert.deepEqual(aimReads, samples.flatMap((t) => {
    const film = context.offset + t;
    return [film, film - h, film + h];
  }));
});

test("composes a carried offset and expresses it back in its root coordinates", async (): Promise<void> => {
  const { context, at } = await circle();
  const local = {
    position: { x: 0.1, y: 0.4, z: 0.3 },
    rotation: AutoMovieEngineQuaternion.prepareAxisAngle(horizontal)(25),
  };
  const root = { type: "root" } as const;
  const target = { type: "offset", of: root, transform: local } as const;
  const world = prepareHumanFrameReader(context, target)();
  const relative = prepareRelativeReferenceFrame(context, { target, in: root });
  for (const t of [0.75, 0.25, 0.75]) {
    const c = Math.cos(omega * t);
    const s = Math.sin(omega * t);
    const { root: p } = at(t);
    close(requireMotionValue(world.at(t)).position, {
      x: p.x + 0.1 * c + 0.3 * s,
      y: p.y + 0.4,
      z: p.z - 0.1 * s + 0.3 * c,
    });
    const shown: IAutoMovieRigidTransform = requireMotionValue(relative(t));
    close(shown.position, local.position);
    close(rotate(shown.rotation, forward), rotate(local.rotation, forward));
    close(rotate(shown.rotation, up), rotate(local.rotation, up));
  }
});

test("binds a carried shoulder, uses the default forward place and refuses a free held target", async (): Promise<void> => {
  const { base, context, at } = await circle();
  const shown = motionActionContext.prepareDisplay(context.body);
  const shoulder = prepareHumanFrameReader(context, { type: "place", name: "shoulder", side: "right" })();
  for (const t of [1, 0.5, 0]) {
    const bones = shown(at(t)).bones;
    const joint = bones[AutoMovieEngineBoneIndex.rightUpperArm];
    const chest = bones[AutoMovieEngineBoneIndex.chest];
    assert(joint && chest);
    const sample: IAutoMovieRigidTransform = requireMotionValue(shoulder.at(t));
    close(sample.position, joint.worldPosition, 1e-6);
    close(rotate(sample.rotation, up), rotate(chest.worldRotation, up), 1e-6);
    close(rotate(sample.rotation, forward), rotate(chest.worldRotation, forward), 1e-6);
  }
  const ahead: IAutoMovieRigidTransform = requireMotionValue(prepareHumanFrameReader(base, { type: "place", name: "ahead" })().at(0));
  const { stature, upperArm, forearm } = context.body.measure;
  const p = base.entry.posture.root;
  close(ahead.position, { x: p.x, y: 0.72 * stature, z: p.z + 0.8 * (upperArm + forearm) });
  close(rotate(ahead.rotation, up), { x: 0, y: 0, z: -1 });
  const refused: ReturnType<HumanFrameAtResult> =
    prepareHumanFrameReader(base, { type: "held", prop: "cup" })().at(0);
  assert.equal(refused.success, false);
  assert.equal(refused.value, null);
  assert.equal(refused.errors[0]?.axis, "target.prop");
});
