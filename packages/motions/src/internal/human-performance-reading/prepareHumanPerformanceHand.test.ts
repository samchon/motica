import { qclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineKinematics,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanSegment,
  IAutoMovieResolvedBone,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { AutoMovieMotionHumanChain } from "../../chain/AutoMovieMotionHumanChain";
import { AutoMovieMotionHumanEveryday } from "../../everyday/AutoMovieMotionHumanEveryday";
import { HumanPerformanceState } from "../performance-state/HumanPerformanceState";
import { standingPerformanceState } from "../test/motions/standingPerformanceState";
import { prepareHumanPerformanceBones } from "./prepareHumanPerformanceBones";
import { prepareHumanPerformanceHand } from "./prepareHumanPerformanceHand";

describe("prepareHumanPerformanceHand", () => {
  test("projects the displayed wrist socket while the arm moves", async () => {
    const { state: standing } = await standingPerformanceState();
    const state = new HumanPerformanceState({
      seed: "displayed grip through gesture",
      performers: [...standing.performers],
      composition: AutoMovieMotionHumanChain.subject("actor").play({
        name: "gesture", template: AutoMovieMotionHumanEveryday.gesture,
        params: { kind: "shrug", count: 1 },
      }).node,
    });
    const person: IAutoMovieMotionHumanSegment.IPerson = state.people[0]!;
    const { gripRight } = person.performer.body.surfaces.sockets;
    const boneIndex: number = AutoMovieEngineBoneIndex[gripRight.bone];
    const projectSocket =
      AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint(
        gripRight,
      );
    const bones = prepareHumanPerformanceBones(state, "actor", [
      gripRight.bone,
    ]);
    const rightHand = prepareHumanPerformanceHand(state, "actor", "right");

    const initial: IAutoMovieRigidTransform = rightHand(0);
    let moved: boolean = false;
    for (const share of [0.2, 0.45, 0.8]) {
      const t: number = state.end * share;
      const wristBone: IAutoMovieResolvedBone = bones(t)[boneIndex]!;
      const actual: IAutoMovieRigidTransform = rightHand(t);
      assert.ok(vclose(actual.position, projectSocket(wristBone), 1e-9));
      assert.ok(qclose(actual.rotation, wristBone.worldRotation, 1e-9));
      moved ||= !vclose(actual.position, initial.position, 1e-3);
    }
    assert.ok(moved);
  });

  test("keeps the final wrist socket when sway is explicitly zero", async () => {
    const { state } = await standingPerformanceState([], { sway: 0 });
    const rightHand = prepareHumanPerformanceHand(state, "actor", "right");
    const atEnd: IAutoMovieRigidTransform = rightHand(state.end);
    const pastEnd: IAutoMovieRigidTransform = rightHand(state.end + 3);
    assert.ok(vclose(pastEnd.position, atEnd.position, 1e-9));
    assert.ok(qclose(pastEnd.rotation, atEnd.rotation, 1e-9));
  });
});
