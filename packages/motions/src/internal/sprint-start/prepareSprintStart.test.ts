import { readMotionFinding } from "../test/motions/readMotionFinding";
import assert from "node:assert/strict";
import { test } from "vitest";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";
import type {
  IAutoMovieMotionHumanAthletics,
  IAutoMovieMotionHumanPrepared,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { AutoMovieMotionHumanEvaluator } from "../../perform/AutoMovieMotionHumanEvaluator";
import { prepareSprintStart } from "./prepareSprintStart";
import { requireMotionValue } from "../test/motions/requireMotionValue";

test("prepares the sprint set with four load-bearing contacts through the gun", async () => {
  const body = await humanFixtureBody("m-average");
  const prepared: IAutoMovieMotionHumanPrepared = requireMotionValue(prepareSprintStart(
    motionActionContext<IAutoMovieMotionHumanAthletics.IParams>(body, {
      hold: 0.7,
    }),
  ));
  assert.equal(prepared.family, "athletics");
  const set = prepared.events.find((event) => event.name === "set");
  const gun = prepared.events.find((event) => event.name === "gun");
  // The crouch reads its provisional 1.3 to 1.8 s within two 12 % spreads.
  assert.ok(set !== undefined && set.time > 1.3 * 0.76 && set.time < 1.8 * 1.24);
  assert.ok(Math.abs(gun!.time - set.time - 0.7) < 1e-12);
  assert.ok(Math.abs(prepared.end - gun!.time - 0.001) < 1e-12);
  assert.deepEqual(
    prepared.contacts.map((contact) => contact.part),
    ["leftFoot", "rightFoot", "leftHand", "rightHand"],
  );
  // The feet plant on the line; the set hands bear through `Bearing.bear`,
  // whose contacts are `bear` (`IAutoMovieMotionHumanContactWindow.kind`).
  for (const contact of prepared.contacts) {
    assert.equal(contact.kind, contact.part.endsWith("Foot") ? "plant" : "bear");
    assert.equal(contact.support.kind, "ground");
    assert.ok(Math.abs(contact.start * prepared.end - set!.time) < 1e-12);
    assert.equal(contact.end, 1);
  }
});

test("sets the smallest sweep body, whose fit meets the film's bounds at the solver's iteration limit", async () => {
  // #5004: f-small's set left every residual under a millimetre at
  // `penaltyIterationLimit`; a frame judges it by what it shows.
  const body = await humanFixtureBody("f-small");
  const prepared: IAutoMovieMotionHumanPrepared = requireMotionValue(prepareSprintStart(
    motionActionContext<IAutoMovieMotionHumanAthletics.IParams>(body, {
      hold: 0.7,
    }),
  ));
  assert.deepEqual(
    prepared.contacts.map((contact) => contact.part),
    ["leftFoot", "rightFoot", "leftHand", "rightHand"],
  );
});

test("lowers the hands to the line without swinging the arms out", async () => {
  // #4895: through the crouch no elbow or hand leaves its shoulder sideways
  // farther than standing or the set itself holds it, within a frame's site
  // bound.
  const body = await humanFixtureBody("m-average");
  const context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanAthletics.IParams> =
    motionActionContext<IAutoMovieMotionHumanAthletics.IParams>(body, {
      hold: 0.7,
    });
  const prepared: IAutoMovieMotionHumanPrepared = requireMotionValue(prepareSprintStart(context));
  const set: number = prepared.events.find((event) => event.name === "set")!
    .time;
  const read = AutoMovieMotionHumanEvaluator.prepareRead(body, prepared);
  const display = motionActionContext.prepareDisplay(body);
  const sides: readonly AutoMovieHumanSide[] = ["left", "right"];
  function outward(t: number): readonly number[] {
    const bones: IAutoMovieResolvedBones = display(
      read(t, [], undefined, context.entry.posture),
    ).bones;
    const at = (bone: keyof typeof AutoMovieEngineBoneIndex): IAutoMovieVector3 =>
      bones[AutoMovieEngineBoneIndex[bone]]!.worldPosition;
    return sides.flatMap((side: AutoMovieHumanSide): number[] => {
      const other: AutoMovieHumanSide = side === "left" ? "right" : "left";
      const shoulder: IAutoMovieVector3 = at(`${side}UpperArm`);
      const across: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
        shoulder,
        at(`${other}UpperArm`),
      );
      const out: IAutoMovieVector3 = AutoMovieEngineVector3.normalize({
        x: across.x,
        y: 0,
        z: across.z,
      });
      return [at(`${side}LowerArm`), at(`${side}Hand`)].map(
        (point: IAutoMovieVector3): number =>
          AutoMovieEngineVector3.dot(
            AutoMovieEngineVector3.subtract(point, shoulder),
            out,
          ),
      );
    });
  }
  const standing: readonly number[] = outward(0);
  const crouched: readonly number[] = outward(set);
  const frames: number = 48;
  for (let frame: number = 1; frame < frames; ++frame) {
    const t: number = (set * frame) / frames;
    outward(t).forEach((offset: number, index: number): void =>
      assert.ok(
        offset <=
          Math.max(standing[index]!, crouched[index]!) +
            AutoMovieEngineFilmTolerance.SITE,
        `point ${index} at ${t} s is ${offset} m out of its shoulder; standing ${standing[index]} m, set ${crouched[index]} m`,
      ),
    );
  }
});

test("refuses invalid set and drive durations before trying to read blocks", async () => {
  const body = await humanFixtureBody("m-average");
  for (const [params, axis] of [
    [{ hold: -0.01, drive: 0, on: "unplaced" }, "hold"],
    [{ hold: 0, drive: 0, on: "unplaced" }, "drive"],
  ] as const) {
    const result: ReturnType<typeof prepareSprintStart> = prepareSprintStart(
      motionActionContext<IAutoMovieMotionHumanAthletics.IParams>(body, params),
    );
    const finding: ReturnType<typeof readMotionFinding> = readMotionFinding(result);
    assert.equal(result.value, null);
    assert.deepEqual([finding.kind, finding.axis], ["parameter", axis]);
  }
});

test("crouches in the runner's own seconds, slower and less regular as a novice", async () => {
  const body = await humanFixtureBody("m-average");
  function set(seed: string, skill: number): number {
    const context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanAthletics.IParams> =
      {
        ...motionActionContext<IAutoMovieMotionHumanAthletics.IParams>(
          body,
          { hold: 0.7 },
          { seed },
        ),
        skill: motionActionContext.skill(skill, seed),
      };
    return requireMotionValue(prepareSprintStart(context)).events.find(
      (event) => event.name === "set",
    )!.time;
  }
  assert.equal(set("s1", 0.5), set("s1", 0.5));
  assert.notEqual(set("s1", 0.5), set("s2", 0.5));
  const seeds: readonly string[] = ["s1", "s2", "s3", "s4", "s5", "s6"];
  const novice: number[] = seeds.map((seed) => set(seed, 0));
  const elite: number[] = seeds.map((seed) => set(seed, 1));
  const mean = (v: readonly number[]): number => v.reduce((a, b) => a + b, 0) / v.length;
  const cv = (v: readonly number[]): number =>
    Math.sqrt(v.reduce((a, b) => a + (b - mean(v)) ** 2, 0) / v.length) / mean(v);
  assert.ok(mean(novice) > mean(elite), `novice ${mean(novice)} s, elite ${mean(elite)} s`);
  assert.ok(cv(novice) > cv(elite), `novice ${cv(novice)}, elite ${cv(elite)}`);
});
