import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineBoneIndex } from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionHumanPerformanceAim,
  IAutoMovieResolvedBone,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanObject } from "../../perform/AutoMovieMotionHumanObject";
import { motionActionContext } from "../test/motions/motionActionContext";
import { standingPerformanceState } from "../test/motions/standingPerformanceState";
import { testAffordance } from "../test/motions/testAffordance";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { prepareHumanAimTarget } from "./prepareHumanAimTarget";

test("maps performer and stature displacements, and owns the reported normals", async (): Promise<void> => {
  const { state, context } = await standingPerformanceState();
  const own: IAutoMovieMotionHumanPerformanceAim.IOwn = {
    body: { ...context.body, measure: { ...context.body.measure, stature: 2 } },
    range: 1.8,
    heights: { low: 0.8, middle: 1.2, high: 1.5 },
    prepareBones: (): never => {
      throw new Error("Point and virtual targets should not resolve a bone");
    },
  };
  const posture = { ...context.entry.posture, root: { x: -8, y: 4, z: 3 }, yaw: -90 };
  const local: IAutoMovieMotionHumanPerformanceAim.IResult = requireMotionValue(prepareHumanAimTarget(
    state,
    { kind: "point", frame: "performer", at: { x: 2, y: 1, z: -3 } },
    own,
  )(0, posture));
  near(local.point, { x: -5, y: 1, z: 5 });
  near(local.normal, { x: 1, y: 0, z: 0 });

  const absolute = { x: 2, y: 3, z: -4 };
  const read = prepareHumanAimTarget(
    state,
    { kind: "point", frame: "world", at: absolute, normal: { x: 0, y: 4, z: 0 } },
    own,
  );
  const first: IAutoMovieMotionHumanPerformanceAim.IResult = requireMotionValue(read(1, posture));
  near(first.point, absolute);
  near(first.normal, { x: 0, y: 1, z: 0 });
  first.normal.y = 30;
  near(requireMotionValue(read(0.2, posture)).normal, { x: 0, y: 1, z: 0 });
  near(requireMotionValue(prepareHumanAimTarget(
    state,
    { kind: "point", frame: "stature", at: { x: 0, y: 0.5, z: 1 } },
    own,
  )(0.5, posture)).point, { x: -10, y: 1, z: 3 });
  near(requireMotionValue(prepareHumanAimTarget(state, { kind: "none" }, own)(1, posture)).point,
    { x: -9.8, y: 1.2, z: 3 });
  near(requireMotionValue(prepareHumanAimTarget(state, { kind: "none", line: "low", range: 2 }, own)(1, posture)).point,
    { x: -10, y: 0.8, z: 3 });
});

test("reads a self-named region from only the supplied head bone", async (): Promise<void> => {
  const { state, context } = await standingPerformanceState();
  const body = context.body;
  const requests: (readonly AutoMovieHumanoidBone[] | undefined)[] = [];
  const posed: IAutoMovieResolvedBone = {
    bone: "head",
    localRotation: { x: 0, y: 0, z: 0, w: 1 },
    worldPosition: { x: 1, y: 2, z: 3 },
    worldRotation: { x: 0, y: 1, z: 0, w: 0 },
  };
  const own: IAutoMovieMotionHumanPerformanceAim.IOwn = {
    body: {
      ...body,
      surfaces: {
        ...body.surfaces,
        regions: {
          ...body.surfaces.regions,
          chin: { bone: "head", point: { x: 0.5, y: 0.25, z: 0.75 }, normal: { x: 0, y: 0, z: 1 } },
        },
      },
    },
    range: 1,
    heights: { low: 0.5, middle: 1, high: 1.5 },
    subject: "actor",
    prepareBones(requested) {
      requests.push(requested);
      const bones: (IAutoMovieResolvedBone | undefined)[] = [];
      bones[AutoMovieEngineBoneIndex.head] = posed;
      return () => bones;
    },
  };
  for (const target of [
    { kind: "self", region: "chin" },
    { kind: "person", subject: "actor", region: "chin" },
  ] as const) {
    const selected: IAutoMovieMotionHumanPerformanceAim.IResult = requireMotionValue(prepareHumanAimTarget(state, target, own)(-3, context.entry.posture));
    near(selected.point, { x: 0.5, y: 2.25, z: 2.25 });
    near(selected.normal, { x: 0, y: 0, z: -1 });
  }
  assert.deepEqual(requests, [["head"], ["head"]]);
});

test("places a declared prop site and names missing targets precisely", async (): Promise<void> => {
  const prop: ReturnType<typeof AutoMovieMotionHumanObject.prop> = AutoMovieMotionHumanObject.prop(
    "rack",
    { affordances: [testAffordance("top", "socket", { x: 0, y: 0.2, z: 0 })] },
    { at: { x: -1, y: 0, z: 4 }, yaw: 0 },
  );
  const { state, context } = await standingPerformanceState([prop]);
  const own: IAutoMovieMotionHumanPerformanceAim.IOwn = {
    body: context.body,
    range: 1,
    heights: { low: 0.5, middle: 1, high: 1.5 },
    prepareBones: (): never => {
      throw new Error("A static independent site should not resolve a performer");
    },
  };
  function aim(target: Parameters<typeof prepareHumanAimTarget>[1]): ReturnType<ReturnType<typeof prepareHumanAimTarget>> {
    return prepareHumanAimTarget(state, target, own)(0.5, context.entry.posture);
  }
  const fixture: ReturnType<typeof motionActionContext> =
    motionActionContext(context.body, {}, { props: [prop] });
  for (const [target, axis] of [
    [{ kind: "prop", subject: "missing", point: "top" }, "prop"],
    [{ kind: "prop", subject: "rack", point: "shelf" }, "target"],
    [{ kind: "person", subject: "missing", region: "chin" }, "performer"],
  ] as const) {
    const missing: ReturnType<typeof aim> = aim(target);
    assert.ok(!missing.success);
    assert.equal(missing.value, null);
    assert.equal(missing.errors[0]?.axis, axis);
    assert.equal(missing.errors[0]?.location?.filmTime, 0.5);
    const observed: ReturnType<typeof aim> = fixture.prepareAim(target)(0.5);
    assert.ok(!observed.success);
    assert.equal(observed.value, null);
    assert.equal(observed.errors[0]?.axis, axis);
    assert.equal(observed.errors[0]?.location?.filmTime, 0.5);
  }
  const actual: IAutoMovieMotionHumanPerformanceAim.IResult = requireMotionValue(
    aim({ kind: "prop", subject: "rack", point: "top" }),
  );
  near(actual.point, { x: -1, y: 0.2, z: 4 });
  near(actual.normal, { x: 0, y: 1, z: 0 });
});

test("an independent prop aim reads no performer bones, even with a named actor", async (): Promise<void> => {
  const prop: ReturnType<typeof AutoMovieMotionHumanObject.prop> = AutoMovieMotionHumanObject.prop(
    "rail",
    { affordances: [testAffordance("eye", "socket", { x: 0, y: 0.5, z: 0 })] },
    { at: { x: 1, y: 0, z: 2 }, yaw: 0 },
  );
  const { state, context }: standingPerformanceState.IResult = await standingPerformanceState([prop]);
  let requests: number = 0;
  const own: IAutoMovieMotionHumanPerformanceAim.IOwn = {
    subject: context.subject, body: context.body,
    range: 1, heights: { low: 0.5, middle: 1, high: 1.5 },
    prepareBones: (): ReturnType<IAutoMovieMotionHumanPerformanceAim.IOwn["prepareBones"]> => {
      ++requests;
      return (): never => {
        throw new Error("An independent rail has no carrier");
      };
    },
  };
  const read: ReturnType<typeof prepareHumanAimTarget> = prepareHumanAimTarget(
    state, { kind: "prop", subject: prop.subject, point: "eye" }, own,
  );
  for (const time of [1, 0, 1])
    near(requireMotionValue(read(time, context.entry.posture)).point, { x: 1, y: 0.5, z: 2 });
  assert.equal(requests, 0);
});

function near(actual: IAutoMovieVector3, expected: IAutoMovieVector3): void {
  for (const axis of ["x", "y", "z"] as const)
    assert.ok(Math.abs(actual[axis] - expected[axis]) < 1e-12, axis);
}
