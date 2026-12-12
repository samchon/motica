import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieJointConstraint, IAutoMovieJointPose, IAutoMovieViolationAppendSink } from "@automovie/interface";

import { prepareValidateJointRom } from "./prepareValidateJointRom";

const BOX: IAutoMovieJointConstraint = { flexion: { min: 0, max: 120 }, abduction: { min: -20, max: 40 }, twist: null };

function joint(flexion: number | null, abduction: number | null, twist: number | null): IAutoMovieJointPose {
  return { bone: "leftLowerArm", flexion, abduction, twist };
}

function collect(): [unknown[][], IAutoMovieViolationAppendSink] {
  const rows: unknown[][] = [];
  return [rows, { push: (...row: unknown[]): void => void rows.push(row) }];
}

describe("prepareValidateJointRom", () => {
  test("reports an axis past its anatomical range with the overshoot", () => {
    const [rows, sink] = collect();
    prepareValidateJointRom("leftLowerArm", BOX)(joint(150, 0, null), "joints[0]", sink);
    assert.deepEqual(rows, [
      ["rom", "joints[0].flexion", "leftLowerArm flexion must be within [0, 120]° (anatomical ROM), but was 150 (30° past limit)", 150, 30],
    ]);
  });

  test("reports a turn about an immobile axis", () => {
    const [rows, sink] = collect();
    prepareValidateJointRom("leftLowerArm", BOX)(joint(10, null, -5), "p", sink);
    assert.deepEqual(rows, [["rom", "p.twist", "leftLowerArm does not move in twist; this axis must be null or 0, but was -5 (5° off)", -5, 5]]);
  });

  test("reads the abduction range widened by flexion", () => {
    const [rows, sink] = collect();
    // Halfway to 90 degrees of flexion, abduction may reach 40 + (100 - 40) / 2 = 70.
    prepareValidateJointRom("leftLowerArm", { ...BOX, abductionFlexed: { flexion: 90, max: 100 } })(joint(45, 80, null), "p", sink);
    assert.deepEqual(rows, [["rom", "p.abduction", "leftLowerArm abduction must be within [-20, 70]° (anatomical ROM), but was 80 (10° past limit)", 80, 10]]);
  });

  test("reads the external-rotation ceiling raised by flexion", () => {
    const [rows, sink] = collect();
    const hip: IAutoMovieJointConstraint = { ...BOX, twist: { min: -45, max: 45 }, twistFlexed: { flexion: 90, max: 60 } };
    // Flexed 60 degrees, the ceiling is 45 + (60 - 45) * 2 / 3 = 55; straight, 45.
    prepareValidateJointRom("leftUpperLeg", hip)({ bone: "leftUpperLeg", flexion: 60, abduction: 0, twist: 54 }, "p", sink);
    assert.deepEqual(rows, []);
    prepareValidateJointRom("leftUpperLeg", hip)({ bone: "leftUpperLeg", flexion: 0, abduction: 0, twist: 54 }, "p", sink);
    assert.deepEqual(rows, [["rom", "p.twist", "leftUpperLeg twist must be within [-45, 45]° (anatomical ROM), but was 54 (9° past limit)", 54, 9]]);
  });

  test("reports a swing past the joint's cone", () => {
    const [rows, sink] = collect();
    const cone: IAutoMovieJointConstraint = { flexion: { min: -90, max: 90 }, abduction: { min: -90, max: 90 }, twist: null, swingDeg: 60 };
    prepareValidateJointRom("leftLowerArm", cone)(joint(60, 60, null), "p", sink);
    // 2 acos(cos^2 30) = 82.8 degrees.
    assert.equal(rows.length, 1);
    assert.equal(rows[0]![1], "p.swing");
    assert.match(String(rows[0]![2]), /combined flexion\+abduction swing must be within 60° of neutral \(the joint's reachable cone\), but was 82\.8° \(22\.8° past the cone\)/);
  });

  test("reports nothing for a pose inside its ranges", () => {
    const [rows, sink] = collect();
    prepareValidateJointRom("leftLowerArm", BOX)(joint(30, -10, 0), "p", sink);
    prepareValidateJointRom("leftLowerArm", BOX)(joint(null, null, null), "p", sink);
    assert.deepEqual(rows, []);
  });

  test("words a swing-twist violation by its swing and twist limits", () => {
    const [rows, sink] = collect();
    prepareValidateJointRom("leftUpperArm", { ...BOX, swingTwist: { twist: { min: -30, max: 30 }, reach: 60 } })(
      { bone: "leftUpperArm", flexion: 150, abduction: 0, twist: 0 },
      "p",
      sink,
    );
    assert.ok(rows.length >= 1);
    for (const row of rows) assert.match(String(row[2]), /^leftUpperArm (must point where its flexion and abduction ranges reach|turn about its own axis must be within \[-30, 30\]°)/);
  });
});
