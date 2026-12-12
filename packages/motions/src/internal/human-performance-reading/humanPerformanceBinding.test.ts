import assert from "node:assert/strict";
import { test } from "vitest";
import type {
  IAutoMovieMotionHumanPerformer,
  IAutoMovieMotionHumanProp,
} from "@automovie/interface";
import {
  AutoMovieMotionHumanChain,
  AutoMovieMotionHumanEveryday,
  AutoMovieMotionHumanPerformance,
} from "../../index";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { standingPerformanceState } from "../test/motions/standingPerformanceState";
import { solve as humanPerformanceHitsSolve } from "../human-hit-resolution/human-performance-hits/solve";
import type { IHumanPerformanceState } from "../performance-state/IHumanPerformanceState";

test("binds each displayed person in constant work and preserves request order", async () => {
  const body = await humanFixtureBody("m-average");
  const subjects: string[] = Array.from(
    { length: 16 },
    (_, index): string => `performer-${index}`,
  );
  let subjectReads: number = 0;
  const performers: IAutoMovieMotionHumanPerformer[] = subjects.map(
    (subject, index): IAutoMovieMotionHumanPerformer => ({
      get subject(): string {
        ++subjectReads;
        return subject;
      },
      body,
      at: { x: index * 2, y: 0, z: 0 },
      yaw: 0,
      proficiency: { type: "level", level: "trained" },
    }),
  );
  const performance: AutoMovieMotionHumanPerformance =
    new AutoMovieMotionHumanPerformance({
      seed: "display-lookup",
      performers,
      composition: AutoMovieMotionHumanChain.subject(subjects[0]!).play({
        name: "stand",
        template: AutoMovieMotionHumanEveryday.stand,
        params: { hold: 1, sway: 0 },
      }).node,
    });
  const reversed: string[] = [...subjects].reverse();
  subjectReads = 0;
  const bound = performance.frame({
    people: [
      ...reversed.map((subject) => ({ subject, pose: true as const })),
      { subject: reversed[0]!, bones: ["head"] },
    ],
  });
  assert.ok(bound.success && bound.value !== null);
  assert.ok(subjectReads <= 2 * subjects.length, `${subjectReads} subject reads`);
  const frame = bound.value(0.5);
  assert.deepEqual(
    frame.people.map(({ subject }) => subject),
    [...reversed, reversed[0]],
  );
  assert.ok(frame.people[0]!.pose);
  assert.ok(frame.people[0]!.bones?.some((bone) => bone?.bone === "head"));
  assert.equal(frame.people[0], frame.people.at(-1));
});

test("keeps the first prop position and resolves the last declaration", async () => {
  const body = await humanFixtureBody("m-average");
  function prop(subject: string, x: number): IAutoMovieMotionHumanProp {
    return {
      subject,
      frame: { position: { x, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } },
      points: {},
    };
  }
  const performance: AutoMovieMotionHumanPerformance =
    new AutoMovieMotionHumanPerformance({
      seed: "prop-lookup",
      performers: [
        {
          subject: "actor",
          body,
          at: { x: 0, y: 0, z: 0 },
          yaw: 0,
          proficiency: { type: "level", level: "trained" },
        },
      ],
      props: [prop("tray", 1), prop("cup", 2), prop("tray", 3)],
      composition: AutoMovieMotionHumanChain.subject("actor").play({
        name: "stand",
        template: AutoMovieMotionHumanEveryday.stand,
        params: { hold: 1, sway: 0 },
      }).node,
    });
  const bound = performance.frame({
    props: [
      { subject: "cup", frame: true },
      { subject: "tray", frame: true },
    ],
  });
  assert.ok(bound.success && bound.value !== null);
  assert.deepEqual(
    bound.value(0.5).props.map(({ frame }) => frame?.position.x),
    [2, 3],
  );
  const refusal = performance.frame({ props: [{ subject: "saucer" }] });
  assert.ok(!refusal.success);
  assert.equal(refusal.errors[0]?.value, "saucer");
  assert.deepEqual(refusal.errors[0]?.feasible, {
    kind: "alternatives",
    values: ["tray", "cup"],
  });
});

test("does not prepare human hit geometry when no sources resolve a hit", async () => {
  const { state } = await standingPerformanceState();
  const person: IHumanPerformanceState["people"][number] = state.people[0]!;
  const { body } = person.performer;
  let regionReads: number = 0;
  const withoutSources: IHumanPerformanceState = {
    ...state,
    people: [
      {
        ...person,
        performer: {
          ...person.performer,
          body: {
            ...body,
            surfaces: {
              ...body.surfaces,
              get regions(): typeof body.surfaces.regions {
                ++regionReads;
                return body.surfaces.regions;
              },
            },
          },
        },
      },
    ],
  };
  assert.deepEqual(humanPerformanceHitsSolve(withoutSources), []);
  assert.equal(regionReads, 0);
});
