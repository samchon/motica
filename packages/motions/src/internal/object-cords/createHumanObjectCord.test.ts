import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanObject } from "@automovie/interface";


import { createHumanObjectCord } from "./createHumanObjectCord";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

const span: IAutoMovieMotionHumanObject.ISpanModel = {
  spans: [{ id: "strap", radius: 0.01, length: 10 }],
  span: (): ReturnType<IAutoMovieMotionHumanObject.SpanReader> => ({
    success: true,
    value: { from: { x: 0, y: 0, z: 0 }, to: { x: 6, y: 0, z: 0 } },
  }),
};

const settings: IAutoMovieMotionHumanObject.ICord = {
  subject: "cord",
  owner: {
    subject: "carrier",
    frame: {
      position: { x: 10, y: 2, z: 0 },
      rotation: { x: 0, y: 1, z: 0, w: 0 },
    },
  },
  links: 3,
  mass: 8,
  solver: {
    fixedStepDuration: 1 / 60,
    gravity: { x: 0, y: -9.81, z: 0 },
    drag: 0,
    iterations: 1,
    stiffness: { structural: 1, shear: 1, bend: 1 },
    compliance: { structural: 0, shear: 0, bend: 0 },
    referenceSpeed: 4,
    maxSteps: 120,
  },
  friction: 0.25,
};

describe("preparing an object cord", () => {
  test("places rest particles in world space and binds endpoints in owner space", () => {
    const prop = requireMotionValue(createHumanObjectCord(span, "strap", settings));
    const soft = prop.soft;
    if (soft === undefined || !("lattice" in soft))
      assert.fail("The cord must declare a soft lattice");

    assert.deepEqual(prop.softSpan, { owner: "carrier", id: "strap", length: 10 });
    assert.deepEqual(soft.lattice, { columns: 1, rows: 4 });
    // A half-turn about Y points the 6 m chord along -X from world x=10.
    assert.deepEqual(soft.rest.slice(0, 3), [10, 2, 0]);
    assert.deepEqual(soft.rest.slice(-3), [4, 2, 0]);
    assert.deepEqual(soft.anchors, [
      {
        id: "from",
        particle: 0,
        position: null,
        binding: {
          kind: "node",
          node: "carrier",
          offset: { x: 0, y: 0, z: 0 },
        },
      },
      {
        id: "to",
        particle: 3,
        position: null,
        binding: {
          kind: "node",
          node: "carrier",
          offset: { x: 6, y: 0, z: 0 },
        },
      },
    ]);
    assert.deepEqual(soft.contact, { thickness: 0.01, friction: 0.25 });
  });

  test("splits mass by link length when the two halves have unequal link counts", () => {
    const soft = requireMotionValue(createHumanObjectCord(span, "strap", settings)).soft;
    if (soft === undefined || !("lattice" in soft))
      assert.fail("The cord must declare a soft lattice");

    // The links weigh 4, 2 and 2 kg. Each endpoint takes half its adjacent links.
    assert.deepEqual(soft.mass, [2, 3, 2, 1]);
  });

  test("reports which declaration prevents constructing the cord", () => {
    const cases = [
      ["absent", settings, "span"],
      ["strap", { ...settings, links: 1 }, "links"],
      ["strap", { ...settings, subject: "carrier" }, "subject"],
    ] as const;
    for (const [id, props, axis] of cases) {
      const finding: ReturnType<typeof readMotionFinding> = readMotionFinding(createHumanObjectCord(span, id, props));
      assert.equal(finding.kind, "parameter");
      assert.equal(finding.axis, axis);
    }
  });
});
