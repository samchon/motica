import assert from "node:assert/strict";
import { nclose, qclose, vclose } from "@automovie/config";
import type { IAutoMovieResult, IAutoMovieModelPart, IAutoMovieTransform } from "@automovie/interface";
import { describe, test } from "vitest";

import { AutoMovieArchetypeFrame } from "../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeEquineFord } from "./AutoMovieArchetypeEquineFord";
import type { AutoMovieArchetypeEquineFordPlan } from "./AutoMovieArchetypeEquineFordPlan";
import { AutoMovieArchetypeHorse } from "./AutoMovieArchetypeHorse";
import { requireArchetypeFixture } from "../internal/seeded-parameters/requireArchetypeFixture";

/** Wade and climb of 8 m and a 4.8 m swim, all at 1.2 m/s on a level bed, with 0.6 s handoffs. */
const GAIT_DISTANCE: number = 8;
const SWIM_DISTANCE: number = 4.8;
const SPEED: number = 1.2;
const HANDOFF: number = 0.6;
const HEADING: number = 37;
const BEFORE: number = 1e-4;

interface IFordBoundary {
  event: AutoMovieArchetypeEquineFordPlan.Event;
  expected: number;
  previous: AutoMovieArchetypeEquineFordPlan.Phase;
  phase: AutoMovieArchetypeEquineFordPlan.Phase;
}

const HORSE: Extract<ReturnType<typeof AutoMovieArchetypeHorse.create>, IAutoMovieResult.ISuccess<unknown>>["value"] = requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "bare" }, 1));

const PARAMS: AutoMovieArchetypeEquineFordPlan.IParams = {
  water: 1.85,
  footing: {
    planes: [{ id: "bed", origin: { x: 0, y: 0, z: 0 }, x: [-50, 50], z: [-25, 50], slope: { x: 0, z: 0 } }],
  },
  start: { x: 0, z: 0, heading: HEADING },
  entry: { legs: [{ kind: "straight", length: GAIT_DISTANCE }], cruise: SPEED, speed: SPEED, gait: "walk" },
  swim: { length: SWIM_DISTANCE, speed: SPEED, cycle: 1.1, immersion: 0.12, neck: 25 },
  recovery: { legs: [{ kind: "straight", length: GAIT_DISTANCE }], cruise: SPEED, speed: SPEED, gait: "walk" },
  transition: HANDOFF,
};

describe("AutoMovieArchetypeEquineFord", (): void => {
  const clip = requireArchetypeFixture(AutoMovieArchetypeEquineFord.create(HORSE, PARAMS));

  function displayed(seconds: number): IAutoMovieTransform[] {
    const sample = requireArchetypeFixture(clip.sample(seconds));
    return sample.archetype.parts.map(
      (part: IAutoMovieModelPart): IAutoMovieTransform => AutoMovieArchetypeFrame.compose(sample.placement, part.transform!),
    );
  }

  test("places each handoff at its authored distance and lets it own its start", (): void => {
    // The wade lasts 8 / 1.2 s and the swim 4.8 / 1.2 = 4 s; each handoff then lasts 0.6 s.
    const float: number = GAIT_DISTANCE / SPEED;
    const land: number = float + SWIM_DISTANCE / SPEED;
    const boundaries: readonly IFordBoundary[] = [
      { event: "float", expected: float, previous: "wading", phase: "floating" },
      { event: "swim", expected: float + HANDOFF, previous: "floating", phase: "swimming" },
      { event: "land", expected: land, previous: "swimming", phase: "landing" },
      { event: "climb", expected: land + HANDOFF, previous: "landing", phase: "climbing" },
    ];
    for (const { event, expected, previous, phase } of boundaries) {
      const seconds: number = clip.events[event];
      assert.ok(nclose(seconds, expected, 1e-12), `${event} at ${seconds}`);
      assert.equal(requireArchetypeFixture(clip.sample(seconds)).phase, phase, event);
      assert.equal(requireArchetypeFixture(clip.sample(seconds - BEFORE)).phase, previous, event);
    }
  });

  test("keeps the trajectory and the displayed parts across both cuts in any seek order", (): void => {
    const samples: number[] = [
      clip.events.float - BEFORE,
      clip.events.float,
      clip.events.float + HANDOFF / 2,
      clip.events.swim,
      clip.events.land - BEFORE,
      clip.events.land,
      clip.events.land + HANDOFF / 2,
      clip.events.climb,
    ];
    const baseline: IAutoMovieTransform[][] = samples.map(displayed);
    const yaw: number = (HEADING * Math.PI) / 180;
    for (let index: number = samples.length - 1; index >= 0; index--) {
      const seconds: number = samples[index]!;
      const at: IAutoMovieTransform = requireArchetypeFixture(clip.sample(seconds)).placement;
      const distance: number = seconds * SPEED;
      assert.ok(nclose(at.translation.x, distance * Math.sin(yaw), 1e-11), `x at ${seconds}`);
      assert.ok(nclose(at.translation.z, distance * Math.cos(yaw), 1e-11), `z at ${seconds}`);
      const reread: IAutoMovieTransform[] = displayed(seconds);
      assert.equal(reread.length, baseline[index]!.length);
      reread.forEach(({ translation, rotation }, part: number): void => {
        const first: IAutoMovieTransform = baseline[index]![part]!;
        assert.ok(vclose(translation, first.translation, 1e-12) && qclose(rotation, first.rotation, 1e-12), `part ${part} at ${seconds}`);
      });
    }
  });

  test("lets landing own a second shared with the end of the first handoff", (): void => {
    const coincident: typeof clip = requireArchetypeFixture(AutoMovieArchetypeEquineFord.create(HORSE, {
      ...PARAMS,
      swim: { ...PARAMS.swim, length: SPEED * HANDOFF },
    }));
    const shared: number = coincident.events.land;
    assert.equal(coincident.events.swim, shared);
    assert.deepEqual(
      coincident.instants
        .filter(({ time, label }): boolean => time === shared && (label === "swim" || label === "land"))
        .map(({ label }): string => label),
      ["swim", "land"],
    );
    assert.deepEqual(
      [
        requireArchetypeFixture(coincident.sample(coincident.events.climb)).phase,
        requireArchetypeFixture(coincident.sample(shared)).phase,
        requireArchetypeFixture(coincident.sample(shared - BEFORE)).phase,
        requireArchetypeFixture(coincident.sample(shared)).phase,
      ],
      ["climbing", "landing", "floating", "landing"],
    );
  });
});
