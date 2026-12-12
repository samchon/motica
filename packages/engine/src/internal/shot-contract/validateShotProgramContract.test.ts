import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieDefinedShot, IAutoMovieShotProgram } from "@automovie/interface";

import { validateShotProgramContract } from "./validateShotProgramContract";

const shot = {
  scene: "kitchen",
  contract: { beat: "pour", durationSeconds: 3, events: [{ id: "spill", window: { from: 1, to: 2 } }] },
} as unknown as IAutoMovieDefinedShot<unknown>;

function program(over: object = {}): IAutoMovieShotProgram {
  return {
    stage: { scene: { id: "kitchen" }, actors: [{ node: "ada" }, { node: "bo" }] },
    blocking: { beat: "pour", duration: 3 },
    performance: { beat: "pour", duration: 3 },
    actors: [{ node: "ada", speed: 1, eyeHeight: 1.6 }],
    eventSamples: [{ id: "spill", time: 1.5 }],
    ...over,
  } as unknown as IAutoMovieShotProgram;
}

const facts = (over: object): string[] =>
  validateShotProgramContract(shot, program(over)).map((diagnostic) => `${diagnostic.path}: ${diagnostic.reason}`);

describe("validateShotProgramContract", (): void => {
  test("a program matching its registration has no diagnostic", (): void => {
    assert.deepEqual(validateShotProgramContract(shot, program()), []);
  });

  test("scene, beats and durations must equal the registration", (): void => {
    const paths = validateShotProgramContract(
      shot,
      program({ stage: { scene: { id: "hall" }, actors: [{ node: "ada" }] }, blocking: { beat: "x", duration: 2 }, performance: { beat: "x", duration: 2 } }),
    ).map((diagnostic) => diagnostic.path);
    assert.deepEqual(paths, [
      "$program.stage.scene.id",
      "$program.blocking.beat",
      "$program.performance.beat",
      "$program.blocking.duration",
      "$program.performance.duration",
    ]);
    assert.equal(
      validateShotProgramContract(shot, program({ blocking: { beat: "x", duration: 3 } }))[0]!.reason,
      '$program.blocking.beat is "x" but the registration requires "pour".',
    );
  });

  test("each actor is one staged node with positive speed and non-negative eye height", (): void => {
    assert.deepEqual(
      facts({
        actors: [
          { node: "ada", speed: 1, eyeHeight: 0 },
          { node: "ada", speed: 1, eyeHeight: 1 },
          { node: "cy", speed: 1, eyeHeight: 1 },
          { node: "bo", speed: 0, eyeHeight: 1 },
          { node: "bo", speed: 1, eyeHeight: -1 },
        ],
      }),
      [
        '$program.actors[1]: $program.actors[1] node "ada" duplicates $program.actors[0].node.',
        '$program.actors[2]: $program.actors[2] node "cy" is absent from stage.actors.',
        "$program.actors[3]: $program.actors[3] speed is 0 instead of above zero.",
        "$program.actors[4]: $program.actors[4] eyeHeight is -1 instead of non-negative.",
      ],
    );
  });

  test("each registered event has one sample inside its window, and no other", (): void => {
    assert.deepEqual(facts({ eventSamples: [] }), ['$program.eventSamples: Event "spill" has no sample.']);
    assert.deepEqual(facts({ eventSamples: [{ id: "spill", time: 2.5 }] }), [
      '$program.eventSamples: Event "spill" is sampled at 2.5s outside 1..2s.',
    ]);
    assert.deepEqual(facts({ eventSamples: [{ id: "spill", time: 1 }, { id: "spill", time: 2 }, { id: "drip", time: 1 }] }), [
      '$program.eventSamples[1].id: Event sample "spill" is duplicated.',
      '$program.eventSamples: Event sample "drip" is not declared by the registered contract.',
    ]);
  });
});
