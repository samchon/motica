import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieResult, IAutoMovieVector3 } from "@automovie/interface";

import { archetypeBandSweep } from "../test/archetypes/archetypeBandSweep";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createKendoArmourArchetype } from "./createKendoArmourArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

/** The repository's provisional kendo armour bands, metres: width, height and depth by piece. */
const BANDS = {
  men: { width: [0.24, 0.27], height: [0.3, 0.34], depth: [0.26, 0.3] },
  do: { width: [0.36, 0.42], height: [0.4, 0.46], depth: [0.06, 0.1] },
  kote: { width: [0.1, 0.12], height: [0.3, 0.36], depth: [0.09, 0.11] },
} satisfies Record<string, Record<string, [number, number]>>;
/** The armour's padding thickness, metres. */
const PAD: number = 0.02;

type Armour = Extract<ReturnType<typeof createKendoArmourArchetype>, IAutoMovieResult.ISuccess<unknown>>["value"];

function near(actual: number, expected: number, label: string): void {
  assert(Math.abs(actual - expected) <= 1e-9, `${label}: ${actual}, ${expected} expected`);
}

function normal(armour: Armour, id: Parameters<Armour["affordance"]>[0]): IAutoMovieVector3 {
  return AutoMovieEngineQuaternion.rotateVector(armour.affordance(id).frame.rotation, AutoMovieEngineVector3.create(0, 1, 0));
}

function sweep(kind: keyof typeof BANDS, axis: "x" | "y" | "z", dimension: "width" | "height" | "depth", measure: (armour: Armour) => number) {
  return {
    name: `kendo ${kind} ${dimension}`,
    minimum: BANDS[kind][dimension][0],
    maximum: BANDS[kind][dimension][1],
    source: `provisional (${axis})`,
    measure: (s: number): number => measure(requireArchetypeFixture(createKendoArmourArchetype({ kind }, s))),
  };
}

describe("createKendoArmourArchetype", (): void => {
  test("draws each piece's dimensions across its bands", (): void => {
    assert.deepEqual(
      archetypeBandSweep([
        sweep("men", "x", "width", (a) => archetypeExtent(a, "x", ["shell"]).size),
        sweep("men", "y", "height", (a) => archetypeExtent(a, "y", ["shell"]).high),
        sweep("men", "z", "depth", (a) => 2 * archetypeExtent(a, "z", ["grille"]).high),
        sweep("do", "x", "width", (a) => archetypeExtent(a, "x", ["plate"]).size),
        sweep("do", "y", "height", (a) => archetypeExtent(a, "y", ["plate"]).size),
        sweep("do", "z", "depth", (a) => archetypeExtent(a, "z", ["plate"]).high),
        sweep("kote", "x", "width", (a) => archetypeExtent(a, "x", ["mitten"]).size),
        sweep("kote", "y", "height", (a) => archetypeExtent(a, "y", ["mitten", "cuff"]).size),
        sweep("kote", "z", "depth", (a) => archetypeExtent(a, "z", ["mitten"]).size),
      ]),
      [],
    );
  });

  test("builds the men round the head: the grille before the face, the flaps below, the throat flap under the grille", (): void => {
    const men: Armour = requireArchetypeFixture(createKendoArmourArchetype({ kind: "men", width: 0.26, height: 0.32, depth: 0.28 }, 1));
    assert.equal(men.name, "kendo men");
    near(archetypeExtent(men, "y", ["shell"]).high, 0.32, "crown");
    near(archetypeExtent(men, "z", ["grille"]).high, 0.14, "grille's face");
    assert(archetypeExtent(men, "y", ["throatFlap"]).high > archetypeExtent(men, "y", ["grille"]).low, "the throat flap meets the grille");
    near(archetypeExtent(men, "y", ["throatFlap"]).low, 0, "throat flap's foot");
    assert(archetypeExtent(men, "x", ["flaps"]).size > archetypeExtent(men, "x", ["shell"]).size, "the flaps spread over the shoulders");
    near(men.affordance("men").frame.translation.y, 0.32, "men target on the crown");
    near(normal(men, "men").y, 1, "men target faces up");
    near(men.affordance("tsuki").frame.translation.z, archetypeExtent(men, "z", ["throatFlap"]).high, "tsuki target on the throat flap");
    near(normal(men, "tsuki").z, 1, "tsuki target faces forward");
    near(men.affordance("wear").frame.translation.y, 0.32 - PAD, "the head seats under the crown's padding");
  });

  test("stands the do its depth before the trunk and opens its strike targets toward the flanks", (): void => {
    const plate: Armour = requireArchetypeFixture(createKendoArmourArchetype({ kind: "do", width: 0.4, height: 0.44, depth: 0.08 }, 2));
    near(archetypeExtent(plate, "z", ["plate"]).high, 0.08, "plate's face");
    near(archetypeExtent(plate, "z", ["plate"]).size, PAD, "plate thickness");
    near(archetypeExtent(plate, "y", ["plate"]).low + archetypeExtent(plate, "y", ["plate"]).high, 0, "centred on the wear point");
    for (const [id, sign] of [
      ["hidariDo", 1],
      ["migiDo", -1],
    ] satisfies ["hidariDo" | "migiDo", number][]) {
      const at = plate.affordance(id).frame.translation;
      // The wearer faces +Z, so the left (hidari) side is +X.
      near(at.x, sign * 0.16, `${id} across`);
      near(at.y, -0.088, `${id} low on the plate`);
      near(at.z, 0.08, `${id} on the face`);
      const n: IAutoMovieVector3 = normal(plate, id);
      near(n.x, sign / Math.SQRT2, `${id} turns toward its flank`);
      near(n.z, 1 / Math.SQRT2, `${id} turns forward`);
    }
  });

  test("joins the kote's cuff to its mitten and targets the forearm's back", (): void => {
    const kote: Armour = requireArchetypeFixture(createKendoArmourArchetype({ kind: "kote", width: 0.11, height: 0.34, depth: 0.1 }, 3));
    near(archetypeExtent(kote, "y", ["cuff"]).low, 0, "cuff's open end");
    near(archetypeExtent(kote, "y", ["cuff"]).high, archetypeExtent(kote, "y", ["mitten"]).low, "cuff into the mitten");
    near(archetypeExtent(kote, "y", ["mitten"]).high, 0.34, "fingertips");
    const target = kote.affordance("kote").frame.translation;
    assert(target.y < archetypeExtent(kote, "y", ["cuff"]).high, "the target lies on the cuff");
    near(target.z, archetypeExtent(kote, "z", ["mitten"]).low, "on the back of the forearm");
    near(normal(kote, "kote").z, -1, "facing away from the palm");
    near(kote.affordance("wear").frame.translation.z, -0.05 + PAD, "the hand inside the back's padding");
  });

  test("hangs the tare's three flaps from the belt without overlap", (): void => {
    const tare: Armour = requireArchetypeFixture(createKendoArmourArchetype({ kind: "tare" }, 4));
    const belt = archetypeExtent(tare, "x", ["belt"]);
    const [right, middle, left] = (["rightFlap", "middleFlap", "leftFlap"] satisfies string[]).map((id) => archetypeExtent(tare, "x", [id]));
    assert(right !== undefined && middle !== undefined && left !== undefined, "three flaps");
    assert(right.low >= belt.low && left.high <= belt.high, "flaps within the belt's width");
    assert(middle.low > right.high, "flap 1 clear of its neighbour");
    assert(left.low > middle.high, "flap 2 clear of its neighbour");
    const beltDepth: number = archetypeExtent(tare, "z", ["belt"]).high;
    for (const id of ["leftFlap", "middleFlap", "rightFlap"]) {
      near(archetypeExtent(tare, "z", [id]).low, beltDepth, `${id} before the belt`);
      near(archetypeExtent(tare, "y", [id]).high, 0, `${id} hangs from the belt's middle`);
    }
  });
});
