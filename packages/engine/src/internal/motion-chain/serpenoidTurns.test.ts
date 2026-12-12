import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieRigidTransform } from "@automovie/interface";

import type { IAutoMovieEngineMotionChainWave } from "../../motion/IAutoMovieEngineMotionChainWave";
import { chainWave } from "./chainWave";

describe("serpenoidTurns", () => {
  /**
   * A biased serpenoid turns each joint about its bias headings' difference,
   * `bias · (L + L_ahead) / 2`, by `2 · winding · |sin(Δφ / 2)|` either way.
   * Over one period the frames' turns stay within that range and reach both
   * of its ends.
   */
  test("gives each joint its bias turn plus the swing its phase lag allows", () => {
    const links: number[] = [0.3, 0.25, 0.25, 0.2];
    const wave = prepared({
      type: "serpenoid",
      links,
      wavelength: 0.8,
      frequency: 1.5,
      winding: 35,
      bias: 0.6,
      plane: { x: 1, y: 0, z: 0 },
    });
    const turns: IAutoMovieEngineMotionChainWave.ITurn[] = wave.turns();
    assert.equal(turns.length, links.length - 1);
    let start: number = 0;
    const midpoints: number[] = links.map((length): number => {
      const midpoint: number = start + length / 2;
      start += length;
      return midpoint;
    });
    for (const [k, turn] of turns.entries()) {
      const lag: number = (2 * Math.PI * (midpoints[k + 1]! - midpoints[k]!)) / 0.8;
      const centre: number = 0.6 * (midpoints[k + 1]! - midpoints[k]!);
      const swing: number = 2 * ((35 * Math.PI) / 180) * Math.abs(Math.sin(lag / 2));
      assert.ok(Math.abs(turn.minimum - ((centre - swing) * 180) / Math.PI) < 1e-9, `joint ${k} least`);
      assert.ok(Math.abs(turn.maximum - ((centre + swing) * 180) / Math.PI) < 1e-9, `joint ${k} greatest`);
    }
    const seen: IAutoMovieEngineMotionChainWave.ITurn[] = sweep(wave, 1 / 1.5);
    for (const [k, turn] of turns.entries()) {
      assert.ok(seen[k]!.minimum >= turn.minimum - 1e-9 && seen[k]!.maximum <= turn.maximum + 1e-9, `joint ${k} within`);
      assert.ok(turn.maximum - seen[k]!.maximum < 1e-4 && seen[k]!.minimum - turn.minimum < 1e-4, `joint ${k} reaches both ends`);
    }
  });

  /** A still serpenoid (zero frequency) holds the turns of its one phase. */
  test("holds a still wave's one turn at each joint", () => {
    const wave = prepared({
      type: "serpenoid",
      links: [0.3, 0.3, 0.3],
      wavelength: 1,
      frequency: 0,
      phase: 0.2,
      winding: 30,
      plane: { x: 1, y: 0, z: 0 },
    });
    const frames: IAutoMovieRigidTransform[] = wave.at(3);
    for (const [k, turn] of wave.turns().entries()) {
      const shown: number = heading(frames[k + 1]!) - heading(frames[k]!);
      assert.equal(turn.minimum, turn.maximum);
      assert.ok(Math.abs(turn.minimum - shown) < 1e-9, `joint ${k}: ${turn.minimum} vs ${shown}`);
    }
  });
});

/** The prepared wave, or a failure naming the refusal. */
function prepared(wave: IAutoMovieEngineMotionChainWave): IAutoMovieEngineMotionChainWave.IPrepared {
  const result = chainWave(wave);
  if (!result.success) throw new Error(`${result.axis}: ${result.fix}`);
  return result.value;
}

/** A frame's turn about `+Y`, the normal of a side along `+X`, degrees. */
function heading(frame: IAutoMovieRigidTransform): number {
  return (2 * Math.atan2(frame.rotation.y, frame.rotation.w) * 180) / Math.PI;
}

/** Each joint's least and greatest turn over 20000 reads of one period. */
function sweep(
  wave: IAutoMovieEngineMotionChainWave.IPrepared,
  period: number,
): IAutoMovieEngineMotionChainWave.ITurn[] {
  const seen: IAutoMovieEngineMotionChainWave.ITurn[] = [];
  for (let i: number = 0; i < 20000; ++i) {
    const frames: IAutoMovieRigidTransform[] = wave.at((i / 20000) * period);
    for (let k: number = 0; k + 1 < frames.length; ++k) {
      const turn: number = heading(frames[k + 1]!) - heading(frames[k]!);
      const range: IAutoMovieEngineMotionChainWave.ITurn | undefined = seen[k];
      if (range === undefined) seen.push({ minimum: turn, maximum: turn });
      else {
        range.minimum = Math.min(range.minimum, turn);
        range.maximum = Math.max(range.maximum, turn);
      }
    }
  }
  return seen;
}
