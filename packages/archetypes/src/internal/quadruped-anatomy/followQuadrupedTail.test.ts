import { vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineGravity, AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieArchetypeError, IAutoMovieModelPart, IAutoMovieTransform, IAutoMovieVector3 } from "@automovie/interface";

import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import { QuadrupedRecord } from "../quadruped-placement/QuadrupedRecord";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import type { IQuadrupedTailBar } from "./IQuadrupedTailBar";
import { followQuadrupedTail } from "./followQuadrupedTail";
import { readQuadrupedTailBars } from "./readQuadrupedTailBars";

const PLACEMENT: IAutoMovieTransform = {
  translation: { x: 0, y: 0, z: 0 },
  rotation: { x: 0, y: 0, z: 0, w: 1 },
  scale: { x: 1, y: 1, z: 1 },
};

const FORWARD: IAutoMovieVector3 = { x: 0, y: 0, z: 1 };

/** Standing to 1 s, 1 m/s² forward to 3 s, 2 m/s to 5 s, braking at 1 m/s² to a halt at 7 s. */
function travel(t: number): number {
  if (t <= 1) return 0;
  if (t <= 3) return 0.5 * (t - 1) ** 2;
  if (t <= 5) return 2 + 2 * (t - 3);
  if (t <= 7) return 6 + 2 * (t - 5) - 0.5 * (t - 5) ** 2;
  return 8;
}

function part(parts: readonly IAutoMovieModelPart[], id: string): IAutoMovieModelPart {
  const found: IAutoMovieModelPart | undefined = parts.find((each: IAutoMovieModelPart): boolean => each.id === id);
  assert.ok(found !== undefined && found.transform !== null, id);
  return found;
}

/** The caudal bars from the dock out. */
function bars(parts: readonly IAutoMovieModelPart[]): IQuadrupedTailBar[] {
  const read: IQuadrupedTailBar[] | undefined = readQuadrupedTailBars(parts)?.(parts);
  assert.ok(read !== undefined);
  return read;
}

/** The tail's dock and its last caudal bar's far end. */
function ends(parts: readonly IAutoMovieModelPart[]): { dock: IAutoMovieVector3; tip: IAutoMovieVector3 } {
  const read: IQuadrupedTailBar[] = bars(parts);
  return { dock: read[0]!.base, tip: read[read.length - 1]!.tip };
}

/** A bar's angle from another's direction, degrees. */
function bent(bar: IQuadrupedTailBar, rigid: IQuadrupedTailBar): number {
  return (
    (AutoMovieEngineVector3.angleBetween(
      AutoMovieEngineVector3.subtract(bar.tip, bar.base),
      AutoMovieEngineVector3.subtract(rigid.tip, rigid.base),
    ) *
      180) /
    Math.PI
  );
}

describe("followQuadrupedTail", (): void => {
  const horse = requireArchetypeFixture(AutoMovieArchetypeHorse.create({}, 1));
  const species = QuadrupedRecord(horse).species;
  const rest: IAutoMovieTransform | null = part(horse.parts, "hindquarters").transform;
  assert.ok(rest !== null);
  // The hindquarters' motion from the neutral model: the identity at rest.
  const pivot: IAutoMovieVector3 = rest.translation;
  const moving = (t: number): IAutoMovieTransform => ({
    ...PLACEMENT,
    translation: AutoMovieEngineVector3.scale(FORWARD, travel(t)),
  });
  const rigid = ends(horse.parts);
  const length: number = AutoMovieEngineVector3.distance(rigid.dock, rigid.tip);

  function follower(quarters: (t: number) => IAutoMovieTransform) {
    const follow = requireArchetypeFixture(
      followQuadrupedTail(horse, species, (t) => ({ success: true, value: quarters(t) }), 30),
    );
    assert.ok(follow !== undefined);
    return (t: number) => ends(follow.sample(horse, PLACEMENT, t, quarters(t)).parts);
  }

  test("trails a start by its steady lag, swings ahead at a halt, and never passes the dock", (): void => {
    const tail = follower(moving);
    assert.ok(vclose(tail(0.5).tip, rigid.tip, 1e-9), "the standing tail lies on the rigid one");
    // A hanging uniform rod lags a steady acceleration a by a / omega^2 = 2 a L / 3 g at its far end; the softer outer bars lag more.
    const lag: number = (2 * 1 * length) / (3 * AutoMovieEngineGravity.STANDARD);
    let trailing: number = Infinity;
    let ahead: number = -Infinity;
    let past: number = -Infinity;
    for (let k: number = 1; k <= 24; ++k) {
      const starting = tail(1 + (2 * k) / 24);
      const halting = tail(5 + (3 * k) / 24);
      trailing = Math.min(trailing, AutoMovieEngineVector3.dot(AutoMovieEngineVector3.subtract(starting.tip, rigid.tip), FORWARD));
      ahead = Math.max(ahead, AutoMovieEngineVector3.dot(AutoMovieEngineVector3.subtract(halting.tip, rigid.tip), FORWARD));
      for (const shown of [starting, halting])
        past = Math.max(past, AutoMovieEngineVector3.dot(AutoMovieEngineVector3.subtract(shown.tip, shown.dock), FORWARD));
    }
    assert.ok(trailing <= -lag / 2, `trailing ${trailing} m against a lag of ${lag} m`);
    assert.ok(ahead > 1e-3, `ahead ${ahead} m`);
    assert.ok(past <= 1e-9, `past the dock by ${past} m`);
  });

  test("bends each caudal bar further from its rigid direction than the one above it as a start drives the tail", (): void => {
    const follow = requireArchetypeFixture(
      followQuadrupedTail(horse, species, (t) => ({ success: true, value: moving(t) }), 30),
    );
    assert.ok(follow !== undefined);
    const rest: IQuadrupedTailBar[] = bars(horse.parts);
    const most: number[] = rest.map((): number => 0);
    for (let k: number = 1; k <= 48; ++k) {
      const time: number = 1 + (2 * k) / 48;
      bars(follow.sample(horse, PLACEMENT, time, moving(time)).parts).forEach(
        (bar: IQuadrupedTailBar, j: number): void => {
          most[j] = Math.max(most[j]!, bent(bar, rest[j]!));
        },
      );
    }
    for (let j: number = 1; j < most.length; ++j) assert.ok(most[j]! > most[j - 1]!, `bar ${j} bends ${most[j]} degrees, bar ${j - 1} ${most[j - 1]}`);
  });

  test("settles on the rigid tail once its slowest bar's decay has shrunk four tail lengths below 0.1 micrometre", (): void => {
    const tail = follower(moving);
    // A hanging hair collective's logarithmic decrement 1.47 (Bechthold et al. 2018).
    const zeta: number = 1.47 / Math.hypot(2 * Math.PI, 1.47);
    // The last bar, from two thirds of the tail to its far end, swings slowest as a stretch of a rod hung from the dock.
    const a: number = (2 * length) / 3;
    const omega: number = Math.sqrt((AutoMovieEngineGravity.STANDARD * ((a + length) / 2) * 3 * (length - a)) / (length ** 3 - a ** 3));
    const settled: number = 7 + Math.log((4 * length) / 1e-7) / (zeta * omega);
    assert.ok(settled < 30);
    assert.ok(vclose(tail(settled).tip, rigid.tip, 1e-6));
  });

  test("reads a second the same in any order", (): void => {
    const order: readonly number[] = [9, 1.4, 5, 1.4, 0.2];
    const shuffled = follower(moving);
    const reads: IAutoMovieVector3[] = order.map((t: number): IAutoMovieVector3 => shuffled(t).tip);
    const fresh = follower(moving);
    [...order.keys()]
      .sort((a: number, b: number): number => (order[a] ?? 0) - (order[b] ?? 0))
      .forEach((index: number): void => {
        const read: IAutoMovieVector3 | undefined = reads[index];
        assert.ok(read !== undefined && vclose(read, fresh(order[index] ?? 0).tip, 0));
      });
  });

  test("reads the body's supplied anchor only once for the tail and its plane", (): void => {
    let preparedReads: number = 0;
    const follow = requireArchetypeFixture(
      followQuadrupedTail(horse, species, (time: number) => {
        ++preparedReads;
        return { success: true, value: moving(time) };
      }, 30),
    );
    assert.ok(follow !== undefined && preparedReads > 0);
    const initial: number = preparedReads;
    for (const time of [1.1, 2.5, 1.1, 0.5])
      follow.sample(horse, PLACEMENT, time, moving(time));
    assert.equal(preparedReads, initial);
  });

  test("keeps the observed tail prefix and the original anchor findings", (): void => {
    const times: number[] = [];
    let refusal: IAutoMovieArchetypeError | undefined;
    let advisory: IAutoMovieArchetypeError | undefined;
    const result = followQuadrupedTail(horse, species, (time: number) => {
      times.push(time);
      if (time >= 2) {
        refusal = finding(time, "error");
        return { success: false, value: null, errors: [refusal] };
      }
      if (advisory === undefined && time >= 1) {
        advisory = finding(time, "warning");
        return { success: true, value: moving(time), warnings: [advisory] };
      }
      return { success: true, value: moving(time) };
    }, 4);
    assert.equal(result.success, false);
    assert.deepEqual(result.errors, [refusal]);
    assert.deepEqual(result.warnings, [advisory]);
    assert.ok(result.value !== null);
    assert.equal(result.value.end, times.at(-2));
    assert.equal(result.errors[0]?.location?.filmTime, times.at(-1));
    assert.ok(times.at(-1)! < 4);
    assert.ok(vclose(
      ends(result.value.sample(horse, PLACEMENT, 0.5, moving(0.5)).parts).tip,
      rigid.tip,
      1e-9,
    ));

    function finding(time: number, severity: "error" | "warning"): IAutoMovieArchetypeError {
      return {
        ...createArchetypeError({
          kind: "parameter",
          archetype: "horse",
          axis: "trajectory",
          value: time,
          feasible: null,
          reason: "The hoof loses its supporting ground.",
          fix: "Extend the ground under the ride.",
          location: { filmTime: time },
        }),
        severity,
      };
    }
  });

  test("swings with the hindquarters' own turn, not only their travel", (): void => {
    // The hindquarters pitch 5 degrees at 1 Hz about their own centre.
    const pitching = (t: number): IAutoMovieTransform => {
      const rotation = AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 })(5 * Math.sin(2 * Math.PI * t));
      return {
        ...PLACEMENT,
        rotation,
        translation: AutoMovieEngineVector3.subtract(pivot, AutoMovieEngineQuaternion.rotateVector(rotation, pivot)),
      };
    };
    const tail = follower(pitching);
    let moved: number = 0;
    for (let k: number = 1; k <= 48; ++k) moved = Math.max(moved, AutoMovieEngineVector3.distance(tail((3 * k) / 48).tip, rigid.tip));
    assert.ok(moved > 1e-3, `${moved} m`);
  });
});
