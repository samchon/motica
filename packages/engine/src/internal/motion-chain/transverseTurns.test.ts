import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieRigidTransform } from "@automovie/interface";

import type { IAutoMovieEngineMotionChainWave } from "../../motion/IAutoMovieEngineMotionChainWave";
import { chainWave } from "./chainWave";

describe("transverseTurns", () => {
  /**
   * Over one period of a wave whose envelope grows unevenly toward the tail,
   * each joint's turn between its chords' frames stays within the published
   * range, and the sampled turns reach both ends of it: the range is the
   * extremes the frames take, not a looser bound.
   */
  test("gives each joint the extremes its frames reach over a period", () => {
    const wave = prepared({
      type: "transverse",
      links: [0.12, 0.1, 0.09, 0.07, 0.05],
      wavelength: 0.35,
      frequency: 2,
      phase: 0.15,
      plane: { x: 1, y: 0, z: 0 },
      amplitude: (distance: number): number => 0.2 * distance ** 2 + 0.04 * distance,
    });
    const turns: IAutoMovieEngineMotionChainWave.ITurn[] = wave.turns();
    assert.equal(turns.length, 4);
    const seen = sweep(wave, 0.5);
    for (const [k, turn] of turns.entries()) {
      assert.ok(turn.maximum > 1, `joint ${k} bends: ${turn.maximum}`);
      assert.equal(turn.minimum, -turn.maximum, `joint ${k} is symmetric`);
      assert.ok(seen[k]!.minimum >= turn.minimum - 1e-9, `joint ${k} least ${seen[k]!.minimum} in ${turn.minimum}`);
      assert.ok(seen[k]!.maximum <= turn.maximum + 1e-9, `joint ${k} greatest ${seen[k]!.maximum} in ${turn.maximum}`);
      assert.ok(turn.maximum - seen[k]!.maximum < 1e-4, `joint ${k} reaches ${turn.maximum}: ${seen[k]!.maximum}`);
      assert.ok(seen[k]!.minimum - turn.minimum < 1e-4, `joint ${k} reaches ${turn.minimum}: ${seen[k]!.minimum}`);
    }
  });

  /** A still wave (zero frequency) holds one phase, so each joint holds one turn. */
  test("holds a still wave's one turn at each joint", () => {
    const wave = prepared({
      type: "transverse",
      links: [0.2, 0.2, 0.2],
      wavelength: 0.5,
      frequency: 0,
      phase: 0.3,
      plane: { x: 0, y: 1, z: 0 },
      amplitude: (distance: number): number => 0.1 * distance,
    });
    const frames: IAutoMovieRigidTransform[] = wave.at(7);
    for (const [k, turn] of wave.turns().entries()) {
      const shown: number = heading(frames[k + 1]!, "x") - heading(frames[k]!, "x");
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

/**
 * A frame's turn, degrees, about the normal `+Z × side`: `+Y` for a side along
 * `+X`, `-X` for one along `+Y`.
 */
function heading(frame: IAutoMovieRigidTransform, about: "x" | "y"): number {
  const component: number = about === "y" ? frame.rotation.y : -frame.rotation.x;
  return (2 * Math.atan2(component, frame.rotation.w) * 180) / Math.PI;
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
      const turn: number = heading(frames[k + 1]!, "y") - heading(frames[k]!, "y");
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
