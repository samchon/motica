import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieEnvironmentModule, IAutoMovieTrack } from "@automovie/interface";

import { AutoMovieArchetypeElevator } from "../../architecture/AutoMovieArchetypeElevator";
import type { AutoMovieArchetypeEnvironment } from "../../environments/AutoMovieArchetypeEnvironment";
import { buildLiftEnvironment } from "./buildLiftEnvironment";
import { liftObjectMotion } from "./liftObjectMotion";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const CAR = requireArchetypeFixture(AutoMovieArchetypeElevator.create(undefined, 7));
const CONTEXT: IAutoMovieEnvironmentModule.IContext = {
  id: "atrium/lift",
  seed: undefined,
  frame: { translation: { x: 2, y: 0, z: -1 }, rotation: { x: 0, y: 0, z: 0, w: 1 }, scale: { x: 1, y: 1, z: 1 } },
  anchor: (id: string) => {
    throw new Error(`no anchor ${id}`);
  },
};
const STOPS = [
  { id: "lobby", height: 0 },
  { id: "mezzanine", height: 4 },
  { id: "roof", height: 9 },
];
// Open at the lobby, ride to the roof without opening at the mezzanine, open at the roof.
const SCHEDULE: AutoMovieArchetypeEnvironment.ILiftKey[] = [
  { seconds: 0, stop: "lobby", doors: "open" },
  { seconds: 2, stop: "lobby", doors: "closed" },
  { seconds: 8, stop: "roof", doors: "closed" },
  { seconds: 9, stop: "roof", doors: "open" },
];
const GAP: number = 0.05;
const { environment } = requireArchetypeFixture(buildLiftEnvironment({ context: CONTEXT, car: CAR, gap: GAP, landingDepth: 1.5, stops: STOPS, first: { seconds: 0, stop: "lobby", doors: "open" } }));
const CLIP = liftObjectMotion(environment, CAR, STOPS, SCHEDULE, GAP);

function translations(node: string): IAutoMovieTrack {
  const track = CLIP.tracks.find(({ channel }) => channel.kind === "node" && channel.node === node && channel.path === "translation");
  assert.ok(track, node);
  return track;
}
function key(track: IAutoMovieTrack, k: number): { x: number; y: number; z: number } {
  const [x, y, z] = track.values.slice(3 * k, 3 * k + 3);
  assert.ok(x !== undefined && y !== undefined && z !== undefined, `key ${k}`);
  return { x, y, z };
}
const distance = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }): number => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

test("keys landing leaves only at the stops the schedule opens", (): void => {
  const landings = CLIP.tracks
    .filter(({ channel }) => channel.kind === "node" && channel.path === "translation" && channel.node.includes("/stops/"))
    .map(({ channel }) => (channel.kind === "node" ? channel.node : ""));
  assert.deepEqual(
    [...landings].sort(),
    ["lobby", "roof"].flatMap((stop) => ["leftDoor", "rightDoor"].map((door) => `atrium/lift/stops/${stop}/doors/${door}`)).sort(),
  );
  assert.equal(CLIP.duration, 9);
  assert.equal(CLIP.id, "atrium/lift/motion");
});

test("slides each open leaf its slider's whole travel from where it stands closed", (): void => {
  for (const door of ["leftDoor", "rightDoor"] satisfies ("leftDoor" | "rightDoor")[]) {
    const travel = CAR.affordance(door).travel;
    assert.ok(typeof travel === "number");
    const lobby = translations(`atrium/lift/stops/lobby/doors/${door}`);
    // Open at 0 s, closed from 2 s on: the lobby leaf moves the travel and back, and stays shut at the roof.
    assert.ok(Math.abs(distance(key(lobby, 0), key(lobby, 1)) - travel) <= 1e-12, door);
    assert.deepEqual(key(lobby, 1), key(lobby, 3));
    const roof = translations(`atrium/lift/stops/roof/doors/${door}`);
    assert.ok(Math.abs(distance(key(roof, 2), key(roof, 3)) - travel) <= 1e-12, door);
    assert.deepEqual(key(roof, 0), key(roof, 2));
    // The cab leaf rides the cab: shut over the ride, so it rises with the cab by the stops' 9 m.
    const cab = translations(`${CLIP.tracks[0]?.channel.kind === "node" ? CLIP.tracks[0].channel.node : ""}/${door}`);
    assert.ok(Math.abs(key(cab, 2).y - key(cab, 1).y - 9) <= 1e-12, door);
  }
});
