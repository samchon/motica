import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionError, IAutoMovieMotionEvent } from "@automovie/interface";

import { prepare } from "./prepare";

const EVENTS: readonly IAutoMovieMotionEvent[] = [
  { name: "ready", time: 0.4 },
  { name: "release", time: 1.4 },
];

describe("prepare", () => {
  test("resolves authored and law-default balance windows on local events and external anchors", () => {
    const local = prepare(
      {
        balance: {
          by: "hips",
          from: { event: "ready" },
          to: { event: "release" },
          weight: 0.6,
          ramp: { in: 0.2, out: 0.2 },
        },
      },
      {},
      10,
      { end: 2, events: EVENTS },
    );
    assert.deepEqual(local, {
      by: "hips",
      start: 0.4,
      end: 1.4,
      weight: 0.6,
      ramp: { in: 0.2, out: 0.2 },
    });

    const anchored = prepare(
      {
        balance: {
          by: "trunk",
          from: { of: "lead", event: "cue" },
          to: { event: "end" },
          weight: 1,
          ramp: { in: 0, out: 0 },
        },
      },
      {},
      3,
      { end: 2, events: EVENTS },
      () => ({ success: true, value: 3.5 }),
    );
    assert.deepEqual(anchored, {
      by: "trunk",
      start: 0.5,
      end: 2,
      weight: 1,
      ramp: { in: 0, out: 0 },
    });
  });

  test("returns null when omitted or zero-weighted and refuses reversed event windows", () => {
    assert.equal(
      prepare({}, { balance: { by: "hips" } }, 0, { end: 2, events: EVENTS }),
      null,
    );
    const findings: IAutoMovieMotionError[] = [];
    const result = prepare(
          {
            balance: {
              by: "hips",
              from: { event: "release" },
              to: { event: "ready" },
            },
          },
          {},
          0,
          { end: 2, events: EVENTS },
          undefined,
          (finding): void => { findings.push(finding); },
    );
    assert.equal(result, null);
    assert.deepEqual(findings.map(({ domain, severity, axis, value }) => ({ domain, severity, axis, value })), [
      { domain: "motion", severity: "error", axis: "balance.to", value: 0.4 },
    ]);
  });
});
