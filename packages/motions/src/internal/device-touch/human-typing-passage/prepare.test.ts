import { AutoMovieEngineTransform } from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieArchetypeError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieRigidTransform,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { typingWitness } from "../../test/motions/authoring/typingWitness";
import { humanFixtureBody } from "../../test/motions/humanFixtureBody";
import { motionActionContext } from "../../test/motions/motionActionContext";
import { prepare } from "./prepare";

test("typing reads the deck and its cover together and preserves a blocked hinge", async (): Promise<void> => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const deck: IAutoMovieMotionHumanProp = typingWitness.keyboardAt(body);
  const controls: IAutoMovieAffordance[] = [
    ...(deck.affordances ?? []),
    { id: "lid", kind: "hinge", frame: AutoMovieEngineTransform.identity(), extent: null, parts: ["cover"] },
  ];
  const blocked: IAutoMovieArchetypeError = {
    domain: "archetype", archetype: "keyboard", kind: "articulation", severity: "error",
    path: "keyboard.lid", axis: "lid", value: -1, feasible: null,
    expected: "a hinge inside its travel",
    reason: "the lid is below its stop",
    fix: "open the lid before typing",
  };
  const warning: IAutoMovieArchetypeError = {
    ...blocked, severity: "warning", reason: "the lid has reached its stop",
  };
  const reads: string[] = [];
  const reader: IAutoMovieMotionHumanPropReader = {
    prop: { ...deck, affordances: controls },
    frame: (): IAutoMovieRigidTransform => {
      reads.push("frame");
      return deck.frame;
    },
    snapshot: (time: number): IAutoMovieMotionHumanPropReader.ISnapshot => {
      reads.push(`snapshot at ${time}`);
      return { frame: deck.frame, posed: { affordances: controls }, diagnostics: [warning, blocked] };
    },
  };
  const context: IAutoMovieMotionHumanActionContext = {
    ...motionActionContext(body, {}, { offset: 2 }),
    prop: (): IAutoMovieMotionHumanPropReader => reader,
  };
  const result: ReturnType<typeof prepare> = prepare(context, { keyboard: deck.subject, text: "fj" });
  assert.equal(result.success, false);
  assert.equal(result.value, null);
  assert.equal(result.errors[0]?.source, blocked);
  assert.equal(result.errors[0]?.location?.filmTime, context.offset);
  assert.equal(result.warnings?.[0]?.source, warning);
  assert.deepEqual(reads, ["snapshot at 2"]);
});
