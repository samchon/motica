import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionSuspension, IAutoMovieVector3 } from "@automovie/interface";

import { STANDARD_GRAVITY } from "../physical-gravity/STANDARD_GRAVITY";
import { suspensionPrepare } from "./suspensionPrepare";

describe("suspensionPrepare", () => {
  const g: number = STANDARD_GRAVITY;
  const base = (acceleration: (t: number) => IAutoMovieVector3): IAutoMovieMotionSuspension.IProps => ({
    acceleration,
    pitch: { frequency: 1.5, damping: 0.5, gradient: 2 },
    roll: { frequency: 1.2, damping: 0.4, gradient: 3 },
    heave: { frequency: 1, damping: 0.3 },
    start: 0,
    end: 2,
  });
  const prepared = (props: IAutoMovieMotionSuspension.IProps): IAutoMovieMotionSuspension.IPrepared => {
    const result = suspensionPrepare(props);
    assert.ok(result.success);
    return result.value;
  };

  test("holds the static offsets −gradient·a_z/g, gradient·a_x/g and −a_y/ω² under a constant load", () => {
    const a: IAutoMovieVector3 = { x: 1, y: 2, z: 3 };
    const omega: number = 2 * Math.PI;
    for (const end of [0, 2]) {
      const { sample } = prepared({ ...base(() => a), end });
      for (const t of [-1, 0, 0.7, 2, 5]) {
        const s = sample(t);
        assert.ok(nclose(s.pitch, (-2 * 3) / g, 1e-12), `${end} ${t}`);
        assert.ok(nclose(s.roll, (3 * 1) / g, 1e-12), `${end} ${t}`);
        assert.ok(nclose(s.heave, -2 / (omega * omega), 1e-12), `${end} ${t}`);
      }
    }
  });

  test("follows the damped step response after a load break", () => {
    const zeta: number = 0.3;
    const omega: number = 2 * Math.PI;
    const damped: number = omega * Math.sqrt(1 - zeta * zeta);
    const { sample } = prepared({
      ...base((t: number): IAutoMovieVector3 => ({ x: 0, y: t < 1 ? 0 : 4, z: 0 })),
      breaks: [1],
    });
    assert.equal(sample(0.5).heave, 0);
    for (const t of [1.3, 1.9, 3]) {
      const tau: number = t - 1;
      const settled: number = -4 / (omega * omega);
      const want: number =
        settled *
        (1 - Math.exp(-zeta * omega * tau) * (Math.cos(damped * tau) + ((zeta * omega) / damped) * Math.sin(damped * tau)));
      assert.ok(nclose(sample(t).heave, want, 1e-12), `${t}`);
    }
  });

  test("refuses a reversed interval, a non-positive step and invalid springs", () => {
    const zero = (): IAutoMovieVector3 => ({ x: 0, y: 0, z: 0 });
    const cases: [IAutoMovieMotionSuspension.IProps, string][] = [
      [{ ...base(zero), end: -1 }, "the interval ends at -1 s before it starts at 0 s"],
      [{ ...base(zero), step: 0 }, "the knot step 0 s is not positive"],
      [{ ...base(zero), pitch: { frequency: 0, damping: 0, gradient: 0 } }, "the pitch frequency 0 Hz is not positive"],
      [{ ...base(zero), roll: { frequency: 1, damping: -1, gradient: 0 } }, "the roll damping ratio -1 is negative"],
      [{ ...base(zero), heave: { frequency: -2, damping: 0 } }, "the heave frequency -2 Hz is not positive"],
    ];
    for (const [props, reason] of cases) {
      const result = suspensionPrepare(props);
      assert.ok(!result.success);
      assert.equal(result.errors[0]!.reason, reason);
    }
  });

  test("accumulates independently invalid clock and spring inputs before requesting acceleration", () => {
    const props = base((): never => { throw new Error("the rejected springs must not read acceleration"); });
    const result = suspensionPrepare({
      ...props, end: -1, step: 0,
      pitch: { ...props.pitch, frequency: 0, damping: -0.5 },
      heave: { frequency: -2, damping: 0.25 },
    });
    if (result.success) assert.fail("invalid clock and spring inputs should fail");
    assert.deepEqual(result.errors.map(({ domain, path, value }) => [domain, path, value]), [
      ["constraint", "$input.end", -1],
      ["constraint", "$input.step", 0],
      ["constraint", "$input.pitch.frequency", 0],
      ["constraint", "$input.pitch.damping", -0.5],
      ["constraint", "$input.heave.frequency", -2],
    ]);
  });
});
