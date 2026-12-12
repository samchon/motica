import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionHumanPerformanceState,
  IAutoMovieRigidTransform,
} from "@automovie/interface";


import type { IHumanPerformanceState } from "../../performance-state/IHumanPerformanceState";
import { prepareDeclared } from "./prepareDeclared";
import { isHumanMotionAbort, type HumanMotionAbort } from "../../human-refusal-diagnostics/humanMotionAbort";

describe("prepareDeclared", () => {
  const state: IAutoMovieMotionHumanPerformanceState.IPropState = propState("box");
  const self: IHumanPerformanceState = placed([propState("cup"), state]);

  test("reads the state the performance declares under the subject", () => {
    assert.equal(prepareDeclared(self, "box")(), state);
  });

  test("refuses an undeclared subject only when it is read, naming the declared ones", () => {
    const read: () => IAutoMovieMotionHumanPerformanceState.IPropState =
      prepareDeclared(self, "lamp");
    assert.throws(read, (error: unknown): boolean =>
      isHumanMotionAbort(error) &&
      error.kind === "affordance" &&
      error.value === "lamp",
    );
    try {
      read();
    } catch (error: unknown) {
      assert.deepEqual((error as HumanMotionAbort).feasible, {
        kind: "alternatives",
        values: ["cup", "box"],
      });
    }
  });
});

function propState(subject: string): IAutoMovieMotionHumanPerformanceState.IPropState {
  const frame: IAutoMovieRigidTransform = {
    position: { x: 0, y: 0, z: 0 },
    rotation: { x: 0, y: 0, z: 0, w: 1 },
  };
  return {
    prop: { subject, frame, points: {} },
    frame: (): IAutoMovieRigidTransform => frame,
    sharedCarry: [],
    tethered: [],
    writers: () => [],
    travel: () => undefined,
    flights: () => [],
  };
}

function placed(
  props: IAutoMovieMotionHumanPerformanceState.IPropState[],
): IHumanPerformanceState {
  return {
    props,
    index: {
      people: new Map(),
      props: new Map(props.map(({ prop }, slot: number): [string, number] => [prop.subject, slot])),
      anchors: new Map(),
      actions: new Map(),
    },
  } as Pick<IHumanPerformanceState, "props" | "index"> as IHumanPerformanceState;
}
