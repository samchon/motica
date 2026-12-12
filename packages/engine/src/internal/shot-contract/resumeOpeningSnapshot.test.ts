import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieBeatEndActorState, IAutoMovieBeatEndState, IAutoMovieStagedSet } from "@automovie/interface";

import { resumeOpeningSnapshot } from "./resumeOpeningSnapshot";

const openingPlants = [{ foot: "left" }];
const opening = {
  actors: [
    { node: "a", gaitPhase: null, rootVelocity: null, footPlants: openingPlants, mount: null },
    { node: "b", gaitPhase: null, rootVelocity: null, footPlants: null, mount: null },
  ],
} as unknown as IAutoMovieBeatEndState;
const state = {
  gaitPhase: 0.5,
  gaitPeriod: 1.2,
  rootVelocity: { x: 1, y: 0, z: 0 },
  footPlants: [{ foot: "right" }],
  mount: null,
} as unknown as IAutoMovieBeatEndActorState;

describe("resumeOpeningSnapshot", (): void => {
  test("returns the opening itself without a prior beat", (): void => {
    assert.equal(resumeOpeningSnapshot(opening, null, undefined), opening);
  });

  test("carries gait, velocity, plants and mount of prior actors as copies", (): void => {
    const [a, b] = resumeOpeningSnapshot(opening, new Map([["a", state]]), undefined).actors;
    assert.equal(a!.gaitPhase, 0.5);
    assert.equal(a!.gaitPeriod, 1.2);
    assert.deepEqual(a!.rootVelocity, state.rootVelocity);
    assert.notEqual(a!.rootVelocity, state.rootVelocity);
    assert.deepEqual(a!.footPlants, state.footPlants);
    assert.equal(b, opening.actors[1]);
  });

  test("keeps the opening plants of an actor whose first support window has no surface", (): void => {
    const supports = [{ node: "a", windows: [{ surfaces: [] }] }] as unknown as IAutoMovieStagedSet["supports"];
    const [a] = resumeOpeningSnapshot(opening, new Map([["a", state]]), supports).actors;
    assert.equal(a!.footPlants, openingPlants);
    assert.equal(a!.gaitPhase, 0.5);
  });
});
