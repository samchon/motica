import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineBoneIndex } from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPerformer,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanSegment,
  IAutoMovieResolvedBone,
  IAutoMovieSkeletonPoseResolution,
  IAutoMovieSoftAnchor,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";

import { HumanPerformanceState } from "../performance-state/HumanPerformanceState";
import { prepareHumanPerformanceCuffHandoff } from "./prepareHumanPerformanceCuffHandoff";
import type { IHumanPerformanceState } from "../performance-state/IHumanPerformanceState";
import { indexHumanPerformanceView } from "../test/motions/indexHumanPerformanceView";

describe("prepareHumanPerformanceCuffHandoff", () => {
  test("shares the two seam observations across four offsets on one hand", async () => {
    const { settle, sameHand } = await fixture();
    const result = settle([
      pin(2, "holder", "rightHand", { x: 1, y: 0, z: 0 }),
      pin(0, "holder", "rightHand", { x: 0, y: 0, z: 0 }),
      pin(3, "holder", "rightHand", { x: 0, y: 2, z: 0 }),
      pin(1, "holder", "rightHand", { x: 0, y: 0, z: 3 }),
    ]);

    assert.ok(result.success);
    assert.equal(result.value.step, 4);
    assert.deepEqual([...result.value.targets], [
      [2, { x: 2, y: 2, z: 3 }],
      [0, { x: 1, y: 2, z: 3 }],
      [3, { x: 1, y: 4, z: 3 }],
      [1, { x: 1, y: 2, z: 6 }],
    ]);
    assert.deepEqual(sameHand.bindings, [["rightHand"]]);
    assert.deepEqual(sameHand.samples, [1, 0.75]);
  });

  test("binds each other hand and other holder once", async () => {
    const { settle, sameHand, otherHand, otherHolder } = await fixture();
    const zero = { x: 0, y: 0, z: 0 };
    const result = settle([
      pin(0, "holder", "rightHand", zero),
      pin(1, "holder", "leftHand", zero),
      pin(2, "other", "rightHand", zero),
      pin(3, "holder", "rightHand", zero),
    ]);

    assert.ok(result.success);
    assert.deepEqual([...result.value.targets.values()], [
      { x: 1, y: 2, z: 3 },
      { x: 4, y: 2, z: 3 },
      { x: 8, y: 2, z: 3 },
      { x: 1, y: 2, z: 3 },
    ]);
    assert.deepEqual(sameHand.samples, [1, 0.75]);
    assert.deepEqual(otherHand.samples, [1, 0.75]);
    assert.deepEqual(otherHolder.samples, [1, 0.75]);
  });

  test("reports both pins a turning hand moves while its origin stays still", async () => {
    const { settle } = await fixture(true);
    const result = settle([
        pin(0, "holder", "rightHand", { x: 0, y: 0, z: 0 }),
        pin(1, "holder", "rightHand", { x: 0.1, y: 0, z: 0 }),
        pin(2, "holder", "rightHand", { x: 0, y: 0, z: 0.1 }),
      ]);
    assert.ok(!result.success);
    assert.equal(result.value, null);
    assert.deepEqual(result.errors.map((error) => error.value), ["pin-1", "pin-2"]);
    assert.ok(result.errors.every((error) => refused(error, "settled at the transfer seam")));
  });

  test("refuses a later moving pin after earlier settled ones", async () => {
    const { settle } = await fixture(true);
    const result = settle([
        pin(0, "holder", "rightHand", { x: 0, y: 0, z: 0 }),
        pin(1, "holder", "leftHand", { x: 0, y: 0, z: 0 }),
        pin(2, "holder", "rightHand", { x: 0, y: 0, z: 0.1 }),
      ]);
    assert.ok(!result.success);
    assert.equal(result.value, null);
    assert.deepEqual(result.errors.map((error) => error.value), ["pin-2"]);
    assert.ok(result.errors.every((error) => refused(error, "settled at the transfer seam")));
  });

  test("admits every binding before reading a frame", async () => {
    const { settle, sameHand } = await fixture(true);
    const result = settle([
        pin(0, "holder", "rightHand", { x: 0.1, y: 0, z: 0 }),
        pin(1, "wearer", "rightHand", { x: 0, y: 0, z: 0 }),
      ]);
    assert.ok(!result.success);
    assert.equal(result.value, null);
    assert.deepEqual(result.errors.map((error) => error.value), ["pin-1"]);
    assert.ok(result.errors.every((error) => refused(error, "separate holder's hand binding")));
    assert.deepEqual(sameHand.samples, []);
  });
});

function refused(error: IAutoMovieMotionError, reason: string): boolean {
  return error.kind === "affordance" &&
    error.axis === "sock.soft.cuffHandoff.anchors" &&
    error.location?.filmTime === 1 &&
    error.reason.includes(reason);
}

async function fixture(turn: boolean = false) {
  const body = await humanFixtureBody("m-average");
  const initial = new HumanPerformanceState({
    seed: "cuff-handoff",
    performers: ["wearer", "holder", "other"].map(
      (subject): IAutoMovieMotionHumanPerformer => ({
        subject,
        body,
        at: { x: 0, y: 0, z: 0 },
        yaw: 0,
        proficiency: { type: "level", level: "trained" },
      }),
    ),
    composition: { type: "sequence", parts: [] },
  });
  const original = body.poseResolution;
  const sameHand = {
    bindings: [] as AutoMovieHumanoidBone[][],
    samples: [] as number[],
  };
  const otherHand = { samples: [] as number[] };
  const otherHolder = { samples: [] as number[] };

  function instrument(
    person: IAutoMovieMotionHumanSegment.IPerson,
    another: boolean,
  ): IAutoMovieMotionHumanSegment.IPerson {
    let time = 0;
    function bind(origin: number): IAutoMovieSkeletonPoseResolution.IRig["prepareBones"] {
      return (requested) => {
        const demand = original.prepareBones(requested);
        const hand = requested[0]!;
        const report = another
          ? otherHolder
          : hand === "rightHand" ? sameHand : otherHand;
        if (report === sameHand) sameHand.bindings.push([...requested]);
        return {
          ...demand,
          map() {
            report.samples.push(time);
            const bones: (IAutoMovieResolvedBone | undefined)[] = [];
            bones[AutoMovieEngineBoneIndex[hand]] = {
              bone: hand,
              localRotation: { x: 0, y: 0, z: 0, w: 1 },
              worldPosition: {
                x: origin + (hand === "leftHand" ? 3 : 0),
                y: 2,
                z: 3,
              },
              worldRotation: turn && time === 0.75
                ? { x: 0, y: 1, z: 0, w: 0 }
                : { x: 0, y: 0, z: 0, w: 1 },
            };
            return bones;
          },
        };
      };
    }
    const reading = { ...original, prepareBones: bind(another ? 8 : 1) };
    return {
      ...person,
      entered(t) {
        time = t;
        return undefined;
      },
      performer: {
        ...person.performer,
        body: {
          ...body,
          get poseResolution() {
            return reading;
          },
        },
      },
    };
  }
  const state: IHumanPerformanceState = indexHumanPerformanceView({
    ...initial,
    end: 2,
    people: [
      initial.people[0]!,
      instrument(initial.people[1]!, false),
      instrument(initial.people[2]!, true),
    ],
  });
  const settle = (anchors: IAutoMovieSoftAnchor[]) => {
    const domain: IAutoMovieMotionHumanProp.IIndexedSoftCloth = {
      type: "indexed-cloth", version: 1, id: "cuff", units: "meter",
      rest: [0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1],
      mass: [1, 1, 1, 1], indices: [0, 1, 2, 0, 2, 3], anchors,
      states: [], colliders: [], wind: null, selfCollision: false,
      solver: { fixedStepDuration: 0.25, stretchCompliance: 0,
        gravity: { x: 0, y: 0, z: 0 }, drag: 0, iterations: 1,
        referenceSpeed: 1, maxSteps: 8 },
    };
    return prepareHumanPerformanceCuffHandoff(state, "sock", domain, {
      at: 1, rim: "cuff", anchors: anchors.map(({ id }) => id).reverse(),
      wearer: "wearer", side: "left",
    }, new Map([["cuff", [0, 1, 2, 3]]]), []);
  };
  return { settle, sameHand, otherHand, otherHolder };
}

function pin(
  particle: number,
  actor: string,
  bone: "leftHand" | "rightHand",
  offset: IAutoMovieVector3,
): IAutoMovieSoftAnchor {
  return { id: `pin-${particle}`, particle, position: null,
    binding: { kind: "actor-bone", actor, bone, offset } };
}
