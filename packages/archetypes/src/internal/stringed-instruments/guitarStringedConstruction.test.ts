import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeInstrument } from "../../music/AutoMovieArchetypeInstrument";
import { INSTRUMENT_BUILD_UNITS } from "../instrument-construction/INSTRUMENT_BUILD_UNITS";
import { guitarStringedConstruction } from "./guitarStringedConstruction";

/** A drawn dreadnought, metres. */
const D = { scale: 0.645, bodyDepth: 0.12, bodyLength: 0.508, bodyWidth: 0.397, nut: 0.043, saddle: 0.0545 };
/** The Martin D-28's 14-fret neck joint and 20 frets. */
const JOINT: number = 14;
const FRETS: number = 20;

function fret(n: number): number {
  return D.scale * (1 - Math.pow(2, -n / 12));
}

function guitar() {
  const builder = new AutoMovieArchetypeBuilder<AutoMovieArchetypeInstrument.Affordance, AutoMovieArchetypeInstrument.Dimension>({
    material: "wood",
    name: "guitar",
    draw: new AutoMovieArchetypeDrawSession<AutoMovieArchetypeInstrument.Dimension>("guitar", INSTRUMENT_BUILD_UNITS, undefined),
  });
  guitarStringedConstruction(builder, D);
  return builder.build(2);
}

function near(actual: number | undefined, expected: number, label: string): void {
  assert(actual !== undefined, `${label}: undefined`);
  assert(Math.abs(actual - expected) <= 1e-12, `${label}: ${actual}, ${expected} expected`);
}

describe("guitarStringedConstruction", (): void => {
  /**
   * @evidence contracts/development/common.md#meaningful-documentation The lap rim and end hooks use the faces that the displayed body actually draws.
   * @evidence contracts/development/testing.md#behavioral-verification Checks the actual named site's frame, shape, span and body ownership.
   * @evidence contracts/development/testing.md#independent-expectations Measures the displayed material part separately from the published site.
   */
  test("puts the thigh bearing and both strap sites on their declared body faces", (): void => {
    const g = guitar();
    const lap = g.affordance("lap");
    const tail = g.affordance("strapTail");
    const heel = g.affordance("strapHeel");
    const bodyX = archetypeExtent(g, "x", ["body"]);
    const bodyY = archetypeExtent(g, "y", ["body"]);
    const bodyZ = archetypeExtent(g, "z", ["body"]);
    assert.equal(lap.kind, "surface");
    near(lap.frame.translation.x, (bodyX.low + bodyX.high) / 2, "lap along the rim");
    near(lap.frame.translation.z, bodyZ.high, "lap on the rim");
    near(lap.width, bodyX.size, "lap span");
    near(lap.depth, bodyY.size, "lap depth");
    near(AutoMovieArchetypeFrame.axis(lap.frame, "y").z, 1, "lap outward normal");
    for (const [hook, x, out] of [[tail, bodyX.low, -1], [heel, bodyX.high, 1]] as const) {
      assert.equal(hook.kind, "hook");
      near(hook.frame.translation.x, x, hook.id);
      near(AutoMovieArchetypeFrame.axis(hook.frame, "y").x, out, `${hook.id} outward normal`);
    }
    for (const site of [lap, tail, heel]) {
      assert.equal(site.materialPart, "body");
      near(site.frame.translation.y, (bodyY.low + bodyY.high) / 2, `${site.id} body depth`);
    }
  });

  test("lays the body on its back from the tail at -X to the neck joint at the origin", (): void => {
    const g = guitar();
    near(archetypeExtent(g, "x", ["body"]).low, -D.bodyLength, "tail");
    near(archetypeExtent(g, "x", ["body"]).high, 0, "neck joint");
    near(archetypeExtent(g, "y", ["body"]).low, 0, "on its back");
    near(archetypeExtent(g, "y", ["body"]).high, D.bodyDepth, "soundboard");
    near(archetypeExtent(g, "z", ["body"]).size, D.bodyWidth, "body width");
  });

  test("runs the neck from the joint to the nut at the fourteenth fret's distance, flush with the soundboard, the headstock beyond", (): void => {
    const g = guitar();
    near(archetypeExtent(g, "x", ["neck"]).high, fret(JOINT), "nut");
    near(archetypeExtent(g, "x", ["neck"]).low, 0, "joint");
    near(archetypeExtent(g, "y", ["neck"]).high, D.bodyDepth, "fingerboard in the soundboard's plane");
    near(archetypeExtent(g, "x", ["headstock"]).low, fret(JOINT), "headstock from the nut");
  });

  test("stops each of the 20 frets midway between it and the fret before, across the board's width there", (): void => {
    const g = guitar();
    const nut: number = fret(JOINT);
    for (let n: number = 1; n <= FRETS; ++n) {
      const at = g.affordance(`fret${n}`);
      const x: number = nut - (fret(n - 1) + fret(n)) / 2;
      near(at.frame.translation.x, x, `fret${n} place`);
      near(at.frame.translation.y, D.bodyDepth, `fret${n} on the board`);
      near(at.length,D.nut + ((D.saddle - D.nut) * (nut - x)) / D.scale, `fret${n} width`);
    }
  });

  test("strings six from the nut to the saddle a scale away, the high E at -Z", (): void => {
    const g = guitar();
    const nut: number = fret(JOINT);
    for (let k: number = 1; k <= 6; ++k) {
      const string = g.affordance(`string${k}`);
      near(string.frame.translation.x, nut - D.scale / 2, `string${k} middle`);
      const share: number = (k - 1) / 5 - 0.5;
      near(string.length,Math.hypot(D.scale, share * (D.saddle - D.nut)), `string${k} length`);
    }
    assert(g.affordance("string1").frame.translation.z < g.affordance("string6").frame.translation.z, "string1 at -Z");
  });

  test("grips the neck along its length and offers the soundboard from the saddle to the joint", (): void => {
    const g = guitar();
    const nut: number = fret(JOINT);
    near(g.affordance("neck").length,nut, "neck grip length");
    near(g.affordance("neck").frame.translation.x, nut / 2, "neck grip middle");
    const body = g.affordance("body");
    near(body.width,D.scale - nut, "soundboard from the saddle");
    near(body.frame.translation.x, (nut - D.scale) / 2, "soundboard middle");
    near(body.depth,D.saddle, "soundboard depth");
  });
});
