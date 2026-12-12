import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  AutoMovieQuaternionTuple,
  IAutoMovieHumanOralAnatomy,
  IAutoMovieHumanTongueRest,
} from "@automovie/interface";

import type { IHumanTongueSection } from "../head/mouth-construction/IHumanTongueSection";
import { humanTongueSections } from "../head/mouth-construction/humanTongueSections";
import { readHumanTongueSection } from "../head/mouth-construction/readHumanTongueSection";
import { HUMAN_MOUTH_PRIOR_MUCOSA } from "../head/mouth-prior/HUMAN_MOUTH_PRIOR_MUCOSA";
import { humanSkeletonMathFromAxisAngle } from "../kinematics/skeleton-math/humanSkeletonMathFromAxisAngle";
import type { IHumanJawRig } from "./IHumanJawRig";
import type { IHumanVisemeTongue } from "./IHumanVisemeTongue";
import { deriveHumanTongueRig } from "./deriveHumanTongueRig";
import { solveHumanVisemeTongues } from "./solveHumanVisemeTongues";

/** A tongue 50 mm long and 22 mm high inside a lower arch. */
const TONGUE: IAutoMovieHumanTongueRest = {
  tip: 60,
  back: 10,
  tipTop: 8,
  dorsum: 22,
  floor: 0,
  margin: [
    [15, 18],
    [30, 17],
    [45, 13],
    [58, 6],
  ],
  molars: 30,
};

const JAW = {
  position: [-0.03, 0.02, 0] as number[],
  rotation: [0, 0, 0, 1] as AutoMovieQuaternionTuple,
};

const sections: IHumanTongueSection[] = humanTongueSections(TONGUE);
const tipY: number = sections.at(-1)!.centre;
const molars: IHumanTongueSection = readHumanTongueSection(sections, 20 / 50);
const dorsumY: number = molars.centre + molars.up;

/**
 * A mouth whose roof stands a few millimetres from the resting tongue: the
 * incisors' edge ahead of and above the tip, the ridge and the palate over
 * it, the roof over the dorsum.
 */
function mouth(
  lift: number,
): Pick<IAutoMovieHumanOralAnatomy, "edge" | "ridge" | "palate" | "cavity"> {
  const roof = (x: number, y: number) => ({
    x,
    y: y - 4,
    width: 20,
    up: 4,
    down: 20,
    sweep: 0,
  });
  return {
    edge: [62, tipY + lift / 2],
    ridge: [57, tipY + lift],
    palate: [43, tipY + lift + 4],
    cavity: [roof(60, tipY + lift + 1), roof(50, tipY + lift + 3), roof(30, dorsumY + lift / 2)],
  };
}

/** A jaw motion named for a viseme, turning `degrees` about -Z. */
function opening(viseme: string, degrees: number): IHumanJawRig.IMotion {
  return {
    channel: `viseme_${viseme}`,
    flexion: degrees,
    abduction: 0,
    twist: 0,
    rotation: humanSkeletonMathFromAxisAngle([0, 0, 1], -degrees),
    residual: [0, 0, 0],
    incisorShift: [0, 0, 0],
  };
}

function miss(t: IHumanVisemeTongue): number {
  return (
    Math.hypot(
      t.reached[0] - t.target[0],
      t.reached[1] - t.target[1],
      t.reached[2] - t.target[2],
    ) * 1000
  );
}

describe("solveHumanVisemeTongues", (): void => {
  const rig = deriveHumanTongueRig(TONGUE, 0, JAW);
  const solve = (lift: number, jaws: IHumanJawRig.IMotion[] = []) =>
    solveHumanVisemeTongues({ rig, tongue: TONGUE, mouth: mouth(lift), jaw: JAW, jaws });

  test("closes each consonant's contact on its place within a mucosa, by the fields that move its point", (): void => {
    const solved: IHumanVisemeTongue[] = solve(5);
    assert.deepEqual(
      solved.map((t: IHumanVisemeTongue): string => t.viseme).sort(),
      ["CH", "DD", "RR", "SS", "TH", "kk", "nn"],
    );
    for (const t of solved) {
      assert.ok(miss(t) < HUMAN_MOUTH_PRIOR_MUCOSA / 10, `${t.viseme} misses ${miss(t)} mm`);
      const fields: string[] = Object.keys(t.pose).sort();
      assert.deepEqual(
        fields,
        t.contact.point === "tip"
          ? ["curl", "height", "protrusion", "tipElevation"]
          : ["height", "protrusion"],
      );
      for (const value of Object.values(t.pose))
        assert.ok(Number.isFinite(value) && Math.abs(value!) <= 1);
      // The pose and the point's weights are symmetric, so the point stays
      // on the midline.
      assert.ok(Math.abs(t.reached[2]) < 1e-9, `${t.viseme} z ${t.reached[2]}`);
    }
    // The places: the edge for TH, the ridge for DD, behind it for CH, over
    // the molars for kk.
    const at = (v: string) => solved.find((t) => t.viseme === v)!.target;
    assert.deepEqual(at("TH").slice(0, 2), [0.062, (tipY + 2.5) / 1000]);
    assert.deepEqual(at("DD").slice(0, 2), [0.057, (tipY + 5) / 1000]);
    assert.ok(at("CH")[0] < at("DD")[0] && at("CH")[0] > 0.043);
    assert.equal(at("kk")[0], 0.03);
  });

  test("closes the contact under the viseme's own jaw, which moves the tongue it carries", (): void => {
    const still = solve(5).find((t) => t.viseme === "DD")!;
    const open = solve(5, [opening("DD", 6)]).find((t) => t.viseme === "DD")!;
    assert.ok(miss(open) < HUMAN_MOUTH_PRIOR_MUCOSA / 10, `DD misses ${miss(open)} mm`);
    // The opened jaw lowers the tongue, so the tip rises further.
    assert.ok(open.pose.tipElevation! + open.pose.curl! + open.pose.height! >
      still.pose.tipElevation! + still.pose.curl! + still.pose.height!);
  });

  test("leaves the rest of the tongue at rest when the roof already touches it", (): void => {
    // A roof on the resting tip needs no field at all.
    const solved = solveHumanVisemeTongues({
      rig,
      tongue: TONGUE,
      mouth: { ...mouth(0), ridge: [60, tipY] },
      jaw: JAW,
      jaws: [],
    });
    const dd = solved.find((t) => t.viseme === "DD")!;
    assert.ok(miss(dd) < 1e-3);
    for (const value of Object.values(dd.pose)) assert.ok(Math.abs(value!) < 1e-3);
  });

  test("holds an unreachable contact's fields in range and still brings the point nearer", (): void => {
    const far = solveHumanVisemeTongues({
      rig,
      tongue: TONGUE,
      mouth: { ...mouth(5), ridge: [60, tipY + 200] },
      jaw: JAW,
      jaws: [],
    }).find((t) => t.viseme === "DD")!;
    for (const value of Object.values(far.pose))
      assert.ok(Number.isFinite(value) && Math.abs(value!) <= 1);
    assert.ok(far.reached[1] * 1000 > tipY + 1);
  });
});
