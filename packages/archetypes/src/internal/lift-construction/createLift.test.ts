import assert from "node:assert/strict";
import { assertArchetypeRefusalReason } from "../test/archetypes/assertArchetypeRefusalReason";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { test } from "vitest";
import type { IAutoMovieArchetypeError, IAutoMovieEnvironmentContribution, IAutoMovieEnvironmentModule } from "@automovie/interface";

import type { AutoMovieArchetypeEnvironment } from "../../environments/AutoMovieArchetypeEnvironment";
import { createLift } from "./createLift";

const PROPS: AutoMovieArchetypeEnvironment.ILiftProps = {
  stops: { lobby: 0, deck: 4 },
  schedule: [
    { seconds: 0, stop: "lobby", doors: "open" },
    { seconds: 2, stop: "lobby", doors: "open" },
    { seconds: 3, stop: "lobby", doors: "open" },
    { seconds: 4, stop: "lobby", doors: "closed" },
    { seconds: 9, stop: "deck", doors: "closed" },
    { seconds: 10, stop: "deck", doors: "open" },
    { seconds: 12, stop: "deck", doors: "open" },
  ],
  gap: 0.05,
  landingDepth: 1.5,
};
function crossing(
  stop: string,
  start: number,
  duration: number,
  direction: "board" | "exit" = "board",
): AutoMovieArchetypeEnvironment.ILiftCrossing {
  return { id: "atrium/lift", stop, direction, start, duration, lead: "left" };
}

test("joins consecutive open keys into one docked window for a transfer", (): void => {
  const lift: AutoMovieArchetypeEnvironment.ILiftDefinition = requireArchetypeFixture(createLift(PROPS));
  // 0 to 2 and 2 to 3 are open at the lobby, one window from 0 to 3.
  assert.deepEqual(requireArchetypeFixture(lift.transfer(crossing("lobby", 1, 2))), {
    from: { prop: "atrium/lift/stops/lobby/landing", surface: "sill" },
    to: { prop: "atrium/lift/cab", surface: "sill" },
    lead: "left",
    duration: 2,
  });
  assert.deepEqual(requireArchetypeFixture(lift.transfer(crossing("deck", 10, 2, "exit"))).to, { prop: "atrium/lift/stops/deck/landing", surface: "sill" });
});

test("refuses a transfer that leaves its docked window, names no stop or has no duration", (): void => {
  const lift: AutoMovieArchetypeEnvironment.ILiftDefinition = requireArchetypeFixture(createLift(PROPS));
  for (const [stop, start, seconds] of [["lobby", 2.5, 1], ["deck", 9, 1], ["deck", 10, 0]] satisfies [string, number, number][])
    assertArchetypeRefusalReason(lift.transfer(crossing(stop, start, seconds)), /is not fully open and docked throughout the transfer/, `${stop} ${start}`);
  assertArchetypeRefusalReason(lift.transfer(crossing("roof", 0, 1)), /^Lift atrium\/lift has no stop named roof\.$/);
  assertArchetypeRefusalReason(lift.transfer({ ...crossing("lobby", 0, 1), id: " lift" }), /must name the lift's scoped instance id/);
});

test("refuses a schedule that is short, starts late, runs back, names no stop or travels open", (): void => {
  const cases: Array<[AutoMovieArchetypeEnvironment.ILiftKey[], RegExp]> = [
    [[{ seconds: 0, stop: "lobby", doors: "open" }], /needs at least two keys and must start at shot second zero/],
    [[{ seconds: 1, stop: "lobby", doors: "open" }, { seconds: 2, stop: "lobby", doors: "open" }], /must start at shot second zero/],
    [[{ seconds: 0, stop: "lobby", doors: "open" }, { seconds: 0, stop: "lobby", doors: "open" }], /key 1 at lobby needs a strictly increasing second/],
    [[{ seconds: 0, stop: "lobby", doors: "open" }, { seconds: 1, stop: "roof", doors: "closed" }], /key 1 names an unknown stop: roof/],
    [[{ seconds: 0, stop: "lobby", doors: "open" }, { seconds: 5, stop: "deck", doors: "closed" }], /travel from lobby to deck requires closed doors at both keys/],
  ];
  for (const [schedule, message] of cases) assertArchetypeRefusalReason(createLift({ ...PROPS, schedule }), message);
});

test("refuses a gap or landing depth that is not positive", (): void => {
  assertArchetypeRefusalReason(createLift({ ...PROPS, gap: 0 }), /^Lift gap must be a positive number of metres\.$/);
  assertArchetypeRefusalReason(createLift({ ...PROPS, landingDepth: -1 }), /^Lift landing depth must be a positive number of metres\.$/);
});

test("reports independent landing, stop, clock and door findings before placement", (): void => {
  const result: ReturnType<typeof createLift> = createLift({
    ...PROPS,
    gap: 0,
    landingDepth: -1,
    schedule: [
      { seconds: 0, stop: "lobby", doors: "open" },
      { seconds: 0, stop: "deck", doors: "closed" },
      { seconds: 2, stop: "tower", doors: "closed" },
    ],
  });
  assert.ok(!result.success);
  assert.equal(result.value, null);
  assert.deepEqual(result.errors.map((issue: IAutoMovieArchetypeError): string => issue.path), [
    "$input.gap", "$input.landingDepth", "$input.schedule[1].seconds",
    "$input.schedule[1].doors", "$input.schedule[2].stop",
  ]);
});

test("keeps all malformed crossing fields without constructing a transfer", (): void => {
  const lift: AutoMovieArchetypeEnvironment.ILiftDefinition = requireArchetypeFixture(createLift(PROPS));
  const result: ReturnType<typeof lift.transfer> = lift.transfer({ ...crossing("roof", 1, 0), id: "" });
  assert.ok(!result.success);
  assert.equal(result.value, null);
  assert.deepEqual(result.errors.map((issue: IAutoMovieArchetypeError): string => issue.path), [
    "$input.stop", "$input.id", "$input.duration",
  ]);
});

test("keys the cab at each stop's height over the schedule's seconds", (): void => {
  const context: IAutoMovieEnvironmentModule.IContext = {
    id: "atrium/lift",
    seed: undefined,
    frame: { translation: { x: 2, y: 0, z: -1 }, rotation: { x: 0, y: 0, z: 0, w: 1 }, scale: { x: 1, y: 1, z: 1 } },
    anchor: (id: string) => {
      throw new Error(`no anchor ${id}`);
    },
  };
  const lift: AutoMovieArchetypeEnvironment.ILiftDefinition = requireArchetypeFixture(createLift(PROPS));
  const assembly: IAutoMovieEnvironmentContribution = requireArchetypeFixture(lift(context));
  const [clip]: NonNullable<IAutoMovieEnvironmentContribution["objectMotions"]> =
    assembly.objectMotions ?? [];
  assert.ok(clip);
  assert.equal(clip.duration, 12);
  const cab = clip.tracks.find((track) => track.channel.kind === "node" && track.channel.path === "translation");
  assert.ok(cab);
  assert.deepEqual(cab.times, [0, 2, 3, 4, 9, 10, 12]);
  const heights = cab.values.filter((_, i) => i % 3 === 1);
  const rise = heights.map((y) => y - (heights[0] ?? 0));
  for (const [k, expected] of [0, 0, 0, 0, 4, 4, 4].entries()) assert.ok(Math.abs((rise[k] ?? NaN) - expected) <= 1e-12, `key ${k}: ${rise[k]}`);
});
