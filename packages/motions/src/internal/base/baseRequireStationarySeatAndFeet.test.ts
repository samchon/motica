import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieMotionHumanPropReader,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { beforeAll, test } from "vitest";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { baseRequireStationarySeatAndFeet } from "./baseRequireStationarySeatAndFeet";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { admitStationarySeat } from "../assisted-transitions/seat/admitStationarySeat";

/** Two seconds from an entry at 1 s: the supports must rest through 3 s. */
const PROPS = {
  duration: 2,
  reason: "the seat moves",
  fix: "sit on a still seat",
};

/** Seated on `seat` with both feet planted on `feet`. */
function seated(
  seat: IAutoMovieMotionHumanEntryState.ISupport["support"],
  feet: IAutoMovieMotionHumanEntryState.ISupport["support"],
): IAutoMovieMotionHumanEntryState["supports"] {
  return [
    { part: "seat", kind: "seat", support: seat },
    { part: "leftFoot", kind: "plant", support: feet },
    { part: "rightFoot", kind: "plant", support: feet },
  ];
}

let body: IAutoMovieMotionHumanBody;
beforeAll(async (): Promise<void> => {
  body = await humanFixtureBody("m-average");
});

for (const operation of ["hold", "shift"] as const)
  test(`reports a missing chair before checking its rest during a ${operation}`, (): void => {
    const entered: IAutoMovieMotionHumanActionContext = motionActionContext(body, {}, {
      offset: 1,
      base: { kind: "seated" },
      supports: seated({ kind: "prop", subject: "chair" }, { kind: "ground" }),
    });
    const result: ReturnType<typeof admitStationarySeat> = operation === "hold"
      ? baseRequireStationarySeatAndFeet(entered, PROPS)
      : admitStationarySeat(entered, PROPS.duration);
    const finding: ReturnType<typeof readMotionFinding> = readMotionFinding(result);
    assert.equal(result.value, null);
    assert.equal(finding.axis, "prop");
    assert.equal(finding.value, "chair");
    assert.equal(finding.location?.filmTime, 1);
  });

/** A context entered at 1 s whose props rest until `until`, counting reads. */
function context(
  supports: IAutoMovieMotionHumanEntryState["supports"],
  until: number,
  reads: string[],
): IAutoMovieMotionHumanActionContext {
  const base: IAutoMovieMotionHumanActionContext = motionActionContext(
    body,
    {},
    { offset: 1, supports },
  );
  return {
    ...base,
    prop: (subject: string): IAutoMovieMotionHumanPropReader => ({
      prop: {
        subject,
        frame: {
          position: { x: 0, y: 0, z: 0 },
          rotation: { x: 0, y: 0, z: 0, w: 1 },
        },
        points: {},
      },
      frame: () => ({
        position: { x: 0, y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
      }),
      restsThrough: (t: number): boolean => {
        reads.push(`${subject}@${t}`);
        return t <= until;
      },
    }),
  };
}

/** Whether a call refuses the base at `part`. */
function refusesAt(result: ReturnType<typeof baseRequireStationarySeatAndFeet>, part: string): void {
  assert.equal(result.value, null);
  const finding = readMotionFinding(result);
  assert.deepEqual([finding.kind, finding.path, finding.value, finding.reason], ["base", "base", part, PROPS.reason]);
}

test("admits a seat and planted feet on the ground or on a prop at rest through the end", () => {
  const ground = { kind: "ground" } as const;
  const bench = { kind: "prop", subject: "bench" } as const;
  const reads: string[] = [];
  assert.ok(baseRequireStationarySeatAndFeet(context(seated(ground, ground), 0, reads), PROPS).success);
  assert.deepEqual(reads, []);
  // Seat and feet on one bench: its rest is read once, at 1 + 2 = 3 s.
  assert.ok(baseRequireStationarySeatAndFeet(context(seated(bench, bench), 3, reads), PROPS).success);
  assert.deepEqual(reads, ["bench@3"]);
});

test("refuses a standing entry, unplanted feet and a prop that moves before the end", () => {
  const ground = { kind: "ground" } as const;
  const standing: IAutoMovieMotionHumanEntryState["supports"] = [
    { part: "leftFoot", kind: "plant", support: ground },
    { part: "rightFoot", kind: "plant", support: ground },
  ];
  refusesAt(
    baseRequireStationarySeatAndFeet(context(standing, 0, []), PROPS),
    "seat",
  );
  const lifted: IAutoMovieMotionHumanEntryState["supports"] = seated(ground, ground).map(
    (support) =>
      support.part === "rightFoot" ? { ...support, kind: "bear" } : support,
  );
  refusesAt(
    baseRequireStationarySeatAndFeet(context(lifted, 0, []), PROPS),
    "rightFoot",
  );
  const reads: string[] = [];
  refusesAt(
    baseRequireStationarySeatAndFeet(
        context(seated({ kind: "prop", subject: "cart" }, ground), 2.5, reads),
        PROPS,
      ),
    "seat",
  );
  assert.deepEqual(reads, ["cart@3"]);
});
