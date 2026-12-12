import { nclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionHumanOperateState,
  IAutoMovieMotionTarget,
} from "@automovie/interface";
import { operateLongInsertTrajectory } from "./operateLongInsertTrajectory";
import type { IProps as IOperateLongInsertTrajectoryProps } from "./operate-long-insert-trajectory/IProps";
import type { IResult as IOperateLongInsertTrajectoryResult } from "./operate-long-insert-trajectory/IResult";
import type { ISegment as IOperateLongInsertTrajectorySegment } from "./operate-long-insert-trajectory/ISegment";
import { prepare as operateStatePrepare } from "./operate-state/prepare";
import { readMotionFinding } from "../../test/motions/readMotionFinding";
import { requireMotionValue } from "../../test/motions/requireMotionValue";

namespace part_operate_long_insert_trajectory {
  /** Rounding of a few sums, metres. */
  const ROUNDING: number = 1e-12;

  /**
   * `operateLongInsertTrajectory` plans a staff driven down a bore hand over hand:
   * both hands push it in together as far as their reach chords on the bore's
   * axis and the mouth's clearance allow, then the steadying hand and the
   * carrying hand slide back out along the staff in turn, and so on to the
   * depth; drawn out, they pull together.
   *
   * Scenarios, a bore at the origin opening along +Z, both shoulders 0.5 m out
   * on its axis reaching 0.6 m (a chord from -0.1 to 1.1 m), the staff held 0.3
   * m behind its working point with the second hand 0.1 m behind, 50 mm off the
   * mouth, its grip running 0.2 to 1.5 m:
   *
   * 1. Driven 0.2 m, it is presented with the hands at 0.3 and 0.4 m and pushed
   *    once to 0.1 and 0.2 m.
   * 2. Driven 0.6 m, the first push stops at the clearance, 0.25 m in; the
   *    steadying hand slides back to its reach, 1.1 m, the carrying hand to 1
   *    m, 0.95 m along the staff; a second push takes it the last 0.35 m.
   * 3. Driven 0.2 m and drawn out, a pull brings the hands back to 0.3 and 0.4 m.
   * 4. A depth past the staff's grip less the clearance and the second hand, 1.35
   *    m, and shoulders 5 m aside of the bore, which no step along it brings
   *    within reach, are refused.
   */
  export function verify(): void {
    const props: IOperateLongInsertTrajectoryProps = {
      mouth: { x: 0, y: 0, z: 0 },
      normal: { x: 0, y: 0, z: 1 },
      shoulders: { A: { x: 0, y: 0, z: 0.5 }, B: { x: 0, y: 0, z: 0.5 } },
      step: { x: 0, y: 0, z: -1 },
      reach: 0.6,
      grip: 0.3,
      shaft: { lo: 0.2, hi: 1.5 },
      clear: 0.05,
      gap: 0.1,
      depth: 0.2,
      withdraw: false,
    };
    function trajectory(
      asked: Partial<IOperateLongInsertTrajectoryProps>,
    ): IOperateLongInsertTrajectoryResult {
      return requireMotionValue(operateLongInsertTrajectory({ ...props, ...asked }));
    }
    function kinds(result: IOperateLongInsertTrajectoryResult): string[] {
      return result.segments.map(
        (s: IOperateLongInsertTrajectorySegment): string => s.kind,
      );
    }
    const shallow: IOperateLongInsertTrajectoryResult = trajectory({});
    assert.ok(kinds(shallow).join() === "push" &&
        shallow.presented.uA === 0.3 &&
        nclose(shallow.presented.uB, 0.4, ROUNDING) &&
        nclose(shallow.segments[0]!.to.uA, 0.1, ROUNDING) &&
        nclose(shallow.segments[0]!.to.uB, 0.2, ROUNDING), "one push");
    const deep: IOperateLongInsertTrajectoryResult = trajectory({
      depth: 0.6,
    });
    const [first, slideB, slideA, second] = deep.segments;
    assert.ok(kinds(deep).join() === "push,slideB,slideA,push" &&
        nclose(first!.to.uA, 0.05, ROUNDING) &&
        nclose(slideB!.to.uB, 1.1, ROUNDING) &&
        nclose(slideA!.to.uA, 1, ROUNDING) &&
        nclose(slideA!.to.slide, 0.95, ROUNDING) &&
        nclose(second!.to.uA, 0.65, ROUNDING), "hand over hand");
    const drawn: IOperateLongInsertTrajectoryResult = trajectory({
      withdraw: true,
    });
    assert.ok(kinds(drawn).join() === "push,pull" &&
        nclose(drawn.segments[1]!.to.uA, 0.3, ROUNDING) &&
        nclose(drawn.segments[1]!.to.uB, 0.4, ROUNDING), "drawn out");
    function refused(asked: Partial<IOperateLongInsertTrajectoryProps>): boolean {
      return readMotionFinding(operateLongInsertTrajectory({ ...props, ...asked })).axis === "kind";
    }
    assert.ok(refused({ depth: 1.4 }) &&
        refused({
          shoulders: { A: { x: 5, y: 0, z: 0.5 }, B: { x: 5, y: 0, z: 0.5 } },
        }), "refusals");
  }
}

namespace part_operate_state {
  /** Rounding of a few products and a turn, metres and degrees. */
  const ROUNDING: number = 1e-12;

  /**
   * `operateState.prepare` reads an operated part's contact over its stroke: a
   * button pressed in against its normal by its travel (5 mm unless given), a
   * knob turned by its turn, a slider drawn out along its normal by its travel,
   * a hinged leaf swung about its line by its swing toward its normal's side,
   * and an insertion driven in by its depth, or in and back out on a cosine
   * when it withdraws.
   *
   * Scenarios, a contact at (0, 1, 0.5) facing +Z, half way through:
   *
   * 1. A button with no travel is 2.5 mm in.
   * 2. A knob of 90 degrees has rolled 45.
   * 3. A slider of 0.3 m is 0.15 m out.
   * 4. A leaf hinged on a vertical line through (0.4, 0, 0.5), swinging 90
   *    degrees, has turned 45: its handle at `foot + R(45) arm` facing turned.
   * 5. An insertion of 0.2 m is 0.1 m in; withdrawing, it is at its full depth
   *    half way and back out at the end.
   */
  export function verify(): void {
    const place: IAutoMovieMotionHumanOperateState.IAtPlace = {
      point: { x: 0, y: 1, z: 0.5 },
      normal: { x: 0, y: 0, z: 1 },
    };
    const at: IAutoMovieMotionTarget = {
      kind: "point",
      frame: "world",
      at: place.point,
    };
    assert.ok(vclose(
        operateStatePrepare({ kind: "button", at }, place, undefined)(0.5)
          .point,
        { x: 0, y: 1, z: 0.5 - 0.0025 },
        ROUNDING,
      ), "a button");
    assert.ok(nclose(
        operateStatePrepare({ kind: "knob", at, turn: 90 }, place, undefined)(
          0.5,
        ).roll,
        45,
        ROUNDING,
      ), "a knob");
    assert.ok(vclose(
        operateStatePrepare(
          { kind: "slider", at, travel: 0.3 },
          place,
          undefined,
        )(0.5).point,
        { x: 0, y: 1, z: 0.65 },
        ROUNDING,
      ), "a slider");
    const swung: IAutoMovieMotionHumanOperateState.IAtResult = operateStatePrepare(
      { kind: "hinge", at, swing: 90 },
      place,
      { point: { x: 0.4, y: 0, z: 0.5 } },
    )(0.5);
    const r: number = Math.SQRT1_2;
    // The arm from the line's foot (0.4, 1, 0.5) is -0.4 X; the pull turns it
    // toward +Z, the normal's side, a quarter turn's half.
    assert.ok(vclose(
        swung.point,
        { x: 0.4 - 0.4 * r, y: 1, z: 0.5 + 0.4 * r },
        ROUNDING,
      ) &&
        Math.abs(Math.hypot(swung.normal.x, swung.normal.z) - 1) <= ROUNDING &&
        Math.abs(Math.abs(swung.normal.x) - r) <= ROUNDING, "a hinged leaf");
    function insert(withdraw: boolean, progress: number): number {
      return operateStatePrepare(
        { kind: "insert", prop: "rod", into: at, depth: 0.2, withdraw },
        place,
        undefined,
      )(progress).point.z;
    }
    assert.ok(nclose(insert(false, 0.5), 0.4, ROUNDING) &&
        nclose(insert(true, 0.5), 0.3, ROUNDING) &&
        nclose(insert(true, 1), 0.5, ROUNDING), "an insertion");
  }
}

/**
 * Check contact readback for an operated part and the trajectory of a long
 * insertion.
 *
 * Scenarios:
 *
 * 1. Read the midpoint of a button press, knob turn, slider translation and hinge
 *    sweep. Compare a one-way insert with a withdrawing insert.
 * 2. Drive a staff 0.2 m in one stroke or 0.6 m with a paired regrip, and return
 *    it when withdrawal is requested. Refuse depth beyond the available handle
 *    and shoulders outside reach.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The cases distinguish operated-part movement, reach and successive hand transfers.
 * @evidence contracts/development/testing.md#behavioral-verification Typed part and bore fixtures exercise the operation-specific reads and inspect the planned segment sequence.
 * @evidence contracts/development/testing.md#independent-expectations Expected positions follow midpoint progress, rotation by half the authored hinge angle, and the given reach chord and bore clearance.
 */
describe("operateLongInsertTrajectory", () => {
  test("reads an operated part's contact back and lays a long insertion's trajectory", async () => {
    part_operate_long_insert_trajectory.verify();
    part_operate_state.verify();
  });
});
