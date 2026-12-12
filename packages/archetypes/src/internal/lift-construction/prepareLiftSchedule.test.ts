import assert from "node:assert/strict";
import { assertArchetypeRefusalReason } from "../test/archetypes/assertArchetypeRefusalReason";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import type { ILiftInterval } from "./ILiftInterval";
import { test } from "vitest";
import type { AutoMovieArchetypeEnvironment } from "../../environments/AutoMovieArchetypeEnvironment";
import { prepareLiftSchedule } from "./prepareLiftSchedule";

function props(schedule: AutoMovieArchetypeEnvironment.ILiftKey[]): AutoMovieArchetypeEnvironment.ILiftProps {
  return { car: {}, stops: { ground: 0, roof: 4 }, gap: 0.03, landingDepth: 1.5, schedule };
}

test("merges consecutive open keys at a stop into one window", (): void => {
  const windows: Map<string, ILiftInterval[]> = requireArchetypeFixture(prepareLiftSchedule(
    props([
      { seconds: 0, stop: "ground", doors: "open" },
      { seconds: 2, stop: "ground", doors: "open" },
      { seconds: 5, stop: "ground", doors: "open" },
      { seconds: 6, stop: "ground", doors: "closed" },
    ]),
  ));
  assert.deepEqual([...windows], [["ground", [{ from: 0, to: 5 }]]]);
});

test("opens separate windows per stop after closed travel", (): void => {
  const windows: Map<string, ILiftInterval[]> = requireArchetypeFixture(prepareLiftSchedule(
    props([
      { seconds: 0, stop: "ground", doors: "open" },
      { seconds: 1, stop: "ground", doors: "open" },
      { seconds: 2, stop: "ground", doors: "closed" },
      { seconds: 6, stop: "roof", doors: "closed" },
      { seconds: 7, stop: "roof", doors: "open" },
      { seconds: 9, stop: "roof", doors: "open" },
    ]),
  ));
  assert.deepEqual(windows.get("ground"), [{ from: 0, to: 1 }]);
  assert.deepEqual(windows.get("roof"), [{ from: 7, to: 9 }]);
});

test("keeps no window for a stop never open across two keys", (): void => {
  const windows: Map<string, ILiftInterval[]> = requireArchetypeFixture(prepareLiftSchedule(
    props([
      { seconds: 0, stop: "ground", doors: "closed" },
      { seconds: 3, stop: "roof", doors: "closed" },
    ]),
  ));
  assert.equal(windows.size, 0);
});

test("refuses a short schedule or one not starting at zero", (): void => {
  assertArchetypeRefusalReason(prepareLiftSchedule(props([{ seconds: 0, stop: "ground", doors: "open" }])), /needs at least two keys/);
  assertArchetypeRefusalReason(prepareLiftSchedule(
        props([
          { seconds: 1, stop: "ground", doors: "open" },
          { seconds: 2, stop: "ground", doors: "open" },
        ]),
      ),
    /must start at shot second zero/,
  );
});

test("refuses an unknown stop, a nonincreasing second and travel with open doors", (): void => {
  assertArchetypeRefusalReason(prepareLiftSchedule(
        props([
          { seconds: 0, stop: "ground", doors: "closed" },
          { seconds: 1, stop: "attic", doors: "closed" },
        ]),
      ),
    /^Lift schedule key 1 names an unknown stop: attic\.$/,
  );
  assertArchetypeRefusalReason(prepareLiftSchedule(
        props([
          { seconds: 0, stop: "ground", doors: "closed" },
          { seconds: 0, stop: "ground", doors: "open" },
        ]),
      ),
    /^Lift schedule key 1 at ground needs a strictly increasing second\.$/,
  );
  assertArchetypeRefusalReason(prepareLiftSchedule(
        props([
          { seconds: 0, stop: "ground", doors: "open" },
          { seconds: 4, stop: "roof", doors: "closed" },
        ]),
      ),
    /^Lift travel from ground to roof requires closed doors at both keys\.$/,
  );
});
