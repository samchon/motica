import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanStagger,
} from "@automovie/interface";

import { humanFixtureBody } from "../../../test/motions/humanFixtureBody";
import { motionActionContext } from "../../../test/motions/motionActionContext";
import { PERTURB_ACTION_ACCEPTS } from "../../contact-response/perturb/PERTURB_ACTION_ACCEPTS";
import { PERTURB_ACTION_INTERRUPTS } from "../../contact-response/perturb/PERTURB_ACTION_INTERRUPTS";
import { prepareStagger } from "./prepareStagger";
import { readMotionFinding } from "../../../test/motions/readMotionFinding";
import { requireMotionValue } from "../../../test/motions/requireMotionValue";

describe("prepareStagger", () => {
  test("catches a stated push with a perturbation's cuts", async () => {
    const body = await humanFixtureBody("m-average");
    const prepared: IAutoMovieMotionHumanPrepared = requireMotionValue(prepareStagger(
      motionActionContext<IAutoMovieMotionHumanStagger.IParams>(body, { speed: 0.8 }),
    ));
    const caught = prepared.events.find((event) => event.name === "caught");
    assert.ok(caught !== undefined && caught.time > 0 && caught.time < prepared.end, "a step catches the push inside the action");
    assert.equal(prepared.interrupts, PERTURB_ACTION_INTERRUPTS);
    assert.equal(prepared.accepts, PERTURB_ACTION_ACCEPTS);
  });

  test("refuses a push no steps catch with the fastest push the body catches", async () => {
    const body = await humanFixtureBody("m-average");
    const refusal: ReturnType<typeof readMotionFinding> = readMotionFinding(
      prepareStagger(motionActionContext<IAutoMovieMotionHumanStagger.IParams>(body, { speed: 6 })),
    );
    if (refusal.axis !== "speed" || refusal.feasible?.kind !== "range")
      throw new Error("a push of 6 m/s is refused on its speed with a feasible range");
    const fastest: number = refusal.feasible.maximum!;
    assert.ok(fastest > 0.8 && fastest < 6, `the fastest caught push ${fastest} m/s lies between a caught and the refused one`);
    const bounded: IAutoMovieMotionHumanPrepared = requireMotionValue(prepareStagger(
      motionActionContext<IAutoMovieMotionHumanStagger.IParams>(body, { speed: fastest }),
    ));
    assert.ok(bounded.events.some((event) => event.name === "caught"), "the reported bound is caught");
  });
});
