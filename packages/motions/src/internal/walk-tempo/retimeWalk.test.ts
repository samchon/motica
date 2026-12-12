import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IWalkTempoClock } from "./IWalkTempoClock";
import type { IWalkTempoPlan } from "./IWalkTempoPlan";
import { retimeWalk } from "./retimeWalk";
import { walkTempoEntrainment } from "./walkTempoEntrainment";
import { requireMotionValue } from "../test/motions/requireMotionValue";

const SPAN: number = 1.25;
const AMPLITUDE: number = 2 * (1 / SPAN - 1);
const START: number = 1;
const LAST: number = START + SPAN;
const END: number = LAST + 1;

/** The plan second at a share of the stretched step: the rate's integral. */
function integrated(u: number): number {
  return START + SPAN * (u + AMPLITUDE * (u / 2 - Math.sin(2 * Math.PI * u) / (4 * Math.PI)));
}

/** A walk clock whose two maps count their calls. */
function countedClock(): { clock: IWalkTempoClock; calls: { forward: number; inverse: number } } {
  const clock: IWalkTempoClock = requireMotionValue(walkTempoEntrainment(
    { subject: "walker", offset: 0 },
    [
      { time: 1, side: "left" },
      { time: 2, side: "right" },
    ],
    [START, LAST],
  ))!;
  const calls = { forward: 0, inverse: 0 };
  return {
    calls,
    clock: {
      toPlan: (film: number): number => {
        ++calls.forward;
        return clock.toPlan(film);
      },
      toFilm: (planned: number): number => {
        ++calls.inverse;
        return clock.toFilm(planned);
      },
    },
  };
}

/** A 3 s plan whose root reads the plan second as x and the film second as z. */
function plan(): IWalkTempoPlan {
  const posture: IWalkTempoPlan["posture"] = (planned, _projection, _evaluation, film) => ({
    root: { x: planned, y: 0, z: film ?? -1 },
    yaw: 0,
    pitch: 0,
    roll: 0,
    joints: {},
    limbs: {},
  });
  return {
    end: 3,
    events: [
      { name: "leftHeelStrike0", time: 1 },
      { name: "touch", time: integrated(0.25) },
      { name: "rightHeelStrike1", time: 2 },
    ],
    contacts: [
      { part: "leftFoot", kind: "plant", start: 1 / 3, end: 2 / 3, support: { kind: "ground" } },
    ],
    contact: "touch",
    posture,
    preparePosture: () => posture,
    horizontalRoot: (planned, film) => ({ x: planned, z: film ?? -1 }),
  };
}

describe("retimeWalk", () => {
  test("inverts the clock once per event, window end and the action end in preparation", () => {
    const { clock, calls } = countedClock();
    const paced = retimeWalk(plan(), clock);
    paced.preparePosture!(["root"]);
    assert.deepEqual(calls, { forward: 0, inverse: 6 });
    assert.equal(paced.end, END);
    assert.equal(paced.events[0]!.time, START);
    assert.ok(Math.abs(paced.events[1]!.time - (START + SPAN / 4)) <= 1e-9);
    assert.equal(paced.events[2]!.time, LAST);
    assert.equal(paced.contacts[0]!.start, START / END);
    assert.equal(paced.contacts[0]!.end, LAST / END);
    assert.equal(paced.contact, "touch");
  });

  test("gives every reader both clocks with one forward map per read and clamps the film second", () => {
    const { clock, calls } = countedClock();
    const paced = retimeWalk(plan(), clock);
    const selected = paced.preparePosture!(["root"]);
    const samples: readonly (readonly [read: number, film: number, plan: number])[] = [
      [1 + SPAN * 0.8, 1 + SPAN * 0.8, integrated(0.8)],
      [0.5, 0.5, 0.5],
      [END + 1, END, 3],
      [START, START, 1],
      [LAST + 0.5, LAST + 0.5, 2.5],
      [LAST, LAST, 2],
      [-1, 0, 0],
      [1 + SPAN * 0.8, 1 + SPAN * 0.8, integrated(0.8)],
    ];
    for (const [read, film, planned] of samples)
      for (const { x, z } of [paced.posture(read).root, selected(read).root, paced.horizontalRoot!(read)]) {
        assert.ok(Math.abs(x - planned) <= 1e-12, `plan second at ${read} s: ${x}`);
        assert.equal(z, film);
      }
    assert.deepEqual(calls, { forward: 3 * samples.length, inverse: 6 });
  });
});
