import assert from "node:assert/strict";
import { test } from "vitest";
import { admitOptions } from "./admitOptions";
import type { IAutoMovieMotionHumanActionContext, IAutoMovieMotionHumanStep } from "@automovie/interface";

const CONTEXT: Pick<IAutoMovieMotionHumanActionContext, "offset" | "subject"> = { offset: 2, subject: "walker" };

function refusedOn(props: IAutoMovieMotionHumanStep.IMeasureLocomote, axes: readonly string[]): void {
  const result: ReturnType<typeof admitOptions> = admitOptions(CONTEXT, props);
  assert.equal(result.success, false);
  assert.equal(result.value, null);
  assert.deepEqual(result.errors.map(({ axis }) => axis), axes);
}

test("admits each level mode with its plain options", () => {
  for (const mode of ["walk", "run", "backpedal", "crouch"] as const)
    assert.equal(admitOptions(CONTEXT, { mode, turn: "step", stop: "rest" }).success, true);
  assert.equal(admitOptions(CONTEXT, { mode: "run", medium: [] }).success, true);
  assert.equal(admitOptions(CONTEXT, {
    mode: "walk", profile: { kind: "elderly" }, medium: [{ type: "wind", velocity: { x: 2, y: 0, z: 0 } }],
  }).success, true);
});

test("refuses another mode, a turn other than in steps, a moving stop or a load", () => {
  for (const mode of ["shuffle", "hop", "prone"] as const)
    refusedOn({ mode }, ["mode"]);
  refusedOn({ mode: "walk", turn: "pivot" }, ["turn"]);
  refusedOn({ mode: "walk", stop: "moving" }, ["stop"]);
  refusedOn({ mode: "walk", load: 10 }, ["load"]);
});

test("keeps a body profile and a medium to walk mode", () => {
  refusedOn({ mode: "run", profile: { kind: "elderly" } }, ["profile"]);
  const medium: readonly IAutoMovieMotionHumanStep.IMedium[] = [{ type: "wind", velocity: { x: 2, y: 0, z: 0 } }] as const;
  refusedOn({ mode: "crouch", medium }, ["medium"]);
  refusedOn({ mode: "run", profile: { kind: "elderly" }, medium }, ["profile", "medium"]);
});
