import { nclose } from "@automovie/config";
import type {
  AutoMovieMotionHumanChannel,
  IAutoMovieMotionClock,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrimitive,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { describe, test } from "vitest";

import {
  linearMotionClock,
} from "../test/motions/synthetic/linearMotionClock";
import {
  syntheticHumanPlan,
} from "../test/motions/synthetic/syntheticHumanPlan";
import { composeMotionHumanAction } from "./composeMotionHumanAction";
import { humanBaseStill } from "../stance-preparation/humanBaseStill";
import { motionClock } from "./motionClock";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

function admittedPlan(props: Parameters<typeof composeMotionHumanAction>[0]): IAutoMovieMotionHumanActionPlan {
  const result = composeMotionHumanAction(props);
  assert.ok(result.success, result.success ? undefined : result.errors[0]?.reason);
  return result.value;
}

describe("composeMotionHumanAction", () => {
  test("keeps placement warnings and drops unplayed events when a writer refuses", () => {
    const error: IAutoMovieMotionError = toHumanMotionError({
      kind: "parameter", axis: "reach", value: 2,
      reason: "outside the available reach", fix: "shorten the reach",
    });
    const warning: IAutoMovieMotionError = { ...error, severity: "warning", axis: "pace" };
    const plan: IAutoMovieMotionHumanActionPlan = admittedPlan({
      base: {
        ...syntheticHumanPlan({ duration: 1 }),
        prepare: () => ({ success: true, value: syntheticHumanPlan({ duration: 1 }), warnings: [warning] }),
      },
      clock: linearMotionClock(1, [{ name: "reach", time: 0.5 }]),
      primitives: [{
        start: 0, end: 1, channels: ["leftArm"],
        write: (posture: IAutoMovieMotionHumanPosture): IAutoMovieMotionHumanPosture => posture,
        ready: () => ({ success: false, value: null, errors: [error] }),
      }],
    });
    const result: ReturnType<NonNullable<typeof plan.prepare>> = plan.prepare!();
    assert.ok(!result.success && result.value !== null);
    assert.deepEqual(result.warnings, [warning]);
    assert.deepEqual(result.errors, [error]);
    assert.deepEqual(result.value.events, []);
  });

  test("shares a prepared prefix within each evaluation scope", () => {
    type Reader = (seconds: number) => IAutoMovieMotionHumanPosture;

    interface IRetainedReaders {
      base?: Reader;
      trunk?: Reader;
      failed?: Reader;
    }

    type QueryMode = "plain" | "nested" | "inner-failure" | "outer-failure";

    const failures: string[] = [];
    const reads: Map<number, number> = new Map();
    const writes: Map<number, number> = new Map();
    const retained: IRetainedReaders = {};
    const sentinel: Error = new Error("owned composer failure");
    const t: number = 0.25;
    const nearby: number = t + Number.EPSILON;
    let mode: QueryMode = "plain";
    let depth: number = 0;
    function check(label: string, condition: boolean): void {
      if (!condition) failures.push(label);
    }
    function count(map: Map<number, number>, seconds: number): void {
      map.set(seconds, (map.get(seconds) ?? 0) + 1);
    }
    function reset(): void {
      reads.clear();
      writes.clear();
    }
    const base: IAutoMovieMotionHumanActionPlan = {
      end: 1,
      contacts: [],
      events: [],
      posture: (seconds: number): IAutoMovieMotionHumanPosture => {
        count(reads, seconds);
        return {
          root: { x: seconds, y: 0, z: 0 },
          yaw: 0,
          pitch: 10 * seconds,
          roll: 0,
          joints: {},
          limbs: {},
        };
      },
    };
    const trunk: IAutoMovieMotionHumanPrimitive = {
      channels: ["trunk"],
      start: 0,
      end: 1,
      prepare: (before: Reader): IAutoMovieMotionHumanPrimitive => {
        retained.base = before;
        check("base prefix during prepare", nclose(before(t).pitch, 2.5, 0));
        before(t);
        before(nearby);
        return trunk;
      },
      write: (
        under: IAutoMovieMotionHumanPosture,
        seconds: number,
        before?: Reader,
      ): IAutoMovieMotionHumanPosture => {
        count(writes, seconds);
        if (before === undefined)
          throw new Error("The composed trunk has no base reader");
        check(
          "nested base prefix first read",
          nclose(before(seconds).pitch, 10 * seconds, 0),
        );
        check(
          "nested base prefix second read",
          nclose(before(seconds).pitch, 10 * seconds, 0),
        );
        return { ...under, pitch: under.pitch + 1 };
      },
    };
    const head: IAutoMovieMotionHumanPrimitive = {
      channels: ["head"],
      start: 0,
      end: 1,
      prepare: (before: Reader): IAutoMovieMotionHumanPrimitive => {
        retained.trunk = before;
        check("trunk prefix during prepare", nclose(before(t).pitch, 3.5, 0));
        before(t);
        return head;
      },
      write: (
        under: IAutoMovieMotionHumanPosture,
        seconds: number,
        before?: Reader,
      ): IAutoMovieMotionHumanPosture => {
        const first: IAutoMovieMotionHumanPosture = before!(seconds);
        if (depth === 1 && mode === "inner-failure") throw sentinel;
        if (depth === 0 && (mode === "nested" || mode === "inner-failure")) {
          depth++;
          try {
            const nested: IAutoMovieMotionHumanPosture = plan!.posture(0.75);
            check("nested numeric result", nclose(nested.joints.head![0], 17, 0));
          } catch (error) {
            if (mode !== "inner-failure" || error !== sentinel) throw error;
          } finally {
            depth--;
          }
        }
        const second: IAutoMovieMotionHumanPosture = retained.trunk!(seconds);
        if (mode === "outer-failure" && depth === 0) throw sentinel;
        return {
          ...under,
          joints: { ...under.joints, head: [first.pitch + second.pitch, 0, 0] },
        };
      },
    };
    const plan: IAutoMovieMotionHumanActionPlan = admittedPlan({
      base,
      clock: motionClock(1, []),
      primitives: [head, trunk],
    });
    check("prepare queries own separate exact-time work", reads.get(t) === 4);
    check(
      "prepare preserves adjacent exact time",
      reads.get(nearby) === 1 && reads.size === 2,
    );
    check(
      "prepare shares nested work only inside each requested trunk prefix",
      writes.get(t) === 2 && !writes.has(nearby),
    );
    for (const scenario of ["plain", "nested", "inner-failure"] as const) {
      mode = scenario;
      reset();
      const shown: IAutoMovieMotionHumanPosture = plan.posture(t);
      check(`${scenario}: root arithmetic`, nclose(shown.root.x, t, 0));
      check(`${scenario}: head arithmetic`, nclose(shown.joints.head![0], 7, 0));
      check(
        `${scenario}: outer scope restored`,
        reads.get(t) === 1 && writes.get(t) === 1,
      );
      check(
        `${scenario}: inner work scope`,
        scenario === "plain"
          ? reads.size === 1
          : reads.get(0.75) === 1 && writes.get(0.75) === 1,
      );
    }
    mode = "plain";
    reset();
    plan.posture(t);
    plan.posture(t);
    check(
      "two public queries own fresh scopes",
      reads.get(t) === 2 && writes.get(t) === 2,
    );
    reset();
    retained.trunk!(t);
    retained.trunk!(t);
    check(
      "retained reader outside evaluation owns fresh scopes",
      reads.get(t) === 2 && writes.get(t) === 2,
    );

    mode = "outer-failure";
    reset();
    let caught: unknown;
    try {
      plan.posture(t);
    } catch (error) {
      caught = error;
    }
    check("outer write preserves its actual exception", caught === sentinel);
    mode = "plain";
    const recovered: IAutoMovieMotionHumanPosture = plan.posture(t);
    check(
      "outer throw releases partial prefixes",
      reads.get(t) === 2 && writes.get(t) === 2,
    );
    check(
      "outer throw leaves correct next value",
      nclose(recovered.joints.head![0], 7, 0),
    );

    reset();
    caught = undefined;
    try {
      composeMotionHumanAction({
        base,
        clock: motionClock(1, []),
        primitives: [
          {
            channels: ["head"],
            start: 0,
            end: 1,
            write: (
              under: IAutoMovieMotionHumanPosture,
            ): IAutoMovieMotionHumanPosture => under,
            prepare: (before: Reader): IAutoMovieMotionHumanPrimitive => {
              retained.failed = before;
              before(t);
              throw sentinel;
            },
          },
        ],
      });
    } catch (error) {
      caught = error;
    }
    check("prepare preserves its actual exception", caught === sentinel);
    retained.failed!(t);
    retained.failed!(t);
    check(
      "throwing prepare releases its retained reader scope",
      reads.get(t) === 3,
    );
    assert.deepEqual(failures, [], "composer evaluation scopes");
  });

  test(
    "prepares each primitive once and reads only active writers and their dependencies",
    () => {
      const calls: string[] = [];
      const base: IAutoMovieMotionHumanActionPlan = {
        ...syntheticHumanPlan({ duration: 2 }),
        prepare: (): ReturnType<NonNullable<IAutoMovieMotionHumanActionPlan["prepare"]>> => {
          calls.push("base");
          return { success: true, value: base };
        },
      };
      function primitive(
        name: string,
        channel: "head" | "leftArm",
        from: number,
        to: number,
        bone: "neck" | "leftLowerArm",
      ): IAutoMovieMotionHumanPrimitive {
        const writer: IAutoMovieMotionHumanPrimitive = {
          channels: [channel],
          start: from,
          end: to,
          write: (
            posture: IAutoMovieMotionHumanPosture,
            seconds: number,
          ): IAutoMovieMotionHumanPosture => ({
            ...posture,
            joints: { ...posture.joints, [bone]: [seconds * 10, 0, 0] },
          }),
          prepare: (): IAutoMovieMotionHumanPrimitive => {
            calls.push(`plan ${name}`);
            return writer;
          },
          ready: (): ReturnType<NonNullable<IAutoMovieMotionHumanPrimitive["ready"]>> => {
            calls.push(`ready ${name}`);
            return { success: true, value: writer };
          },
        };
        return writer;
      }
      // Given arm first: the composer writes in channel order.
      const plan: IAutoMovieMotionHumanActionPlan = admittedPlan({
        base,
        clock: linearMotionClock(2, []),
        primitives: [
          primitive("elbow", "leftArm", 0.5, 2, "leftLowerArm"),
          primitive("nod", "head", 0, 1, "neck"),
        ],
      });

      assert.deepEqual(
        calls,
        [
          "plan nod",
          "plan elbow",
        ],
        "planned when composed",
      );

      const both: IAutoMovieMotionHumanPosture = plan.posture(0.75);
      const late: IAutoMovieMotionHumanPosture = plan.posture(1.5);
      assert.ok(
        both.joints.neck?.[0] === 7.5 &&
        both.joints.leftLowerArm?.[0] === 7.5 &&
        late.joints.neck === undefined &&
        late.joints.leftLowerArm?.[0] === 15 &&
        late.root.y === 0.9,
        "each primitive writes inside its window",
      );

      calls.length = 0;
      requireMotionValue(plan.prepare!());
      assert.deepEqual(
        calls,
        [
          "base",
          "ready nod",
          "ready elbow",
        ],
        "the base, then each primitive",
      );
      assert.deepEqual(
        plan.channels,
        [
          "head",
          "leftArm",
        ],
        "the claimed channels",
      );

      const overlap = composeMotionHumanAction({
        base,
        clock: linearMotionClock(2, []),
        primitives: [
          primitive("a", "head", 0, 1, "neck"),
          primitive("b", "head", 0.5, 1.5, "neck"),
        ],
      });
      assert.equal(overlap.success, false);
      assert.equal(overlap.value, null);
      assert.deepEqual(overlap.errors.map((finding) => [finding.kind, finding.axis, finding.value]), [
        ["channel", "channel", "head"],
      ]);
      assert.throws(() => composeMotionHumanAction({
        base,
        clock: linearMotionClock(2, []),
        primitives: [primitive("c", "head", 1, 3, "neck")],
      }), /window outside its action/);

      const demands: (readonly AutoMovieMotionHumanChannel[] | undefined)[] = [];
      const counted: IAutoMovieMotionHumanActionPlan = {
        ...base,
        preparePosture: (channels) => (seconds) => {
          demands.push(channels);
          return base.posture(seconds);
        },
      };
      const sampled: number[] = [];
      function read(
        reads: NonNullable<IAutoMovieMotionHumanPrimitive["reads"]>,
      ): IAutoMovieMotionHumanActionPlan {
        return admittedPlan({
          base: counted,
          clock: linearMotionClock(2, []),
          primitives: [
            { ...primitive("elbow", "leftArm", 0.5, 2, "leftLowerArm"), reads },
          ],
        });
      }
      const fixed: IAutoMovieMotionHumanActionPlan = read(["root"]);
      const varying: IAutoMovieMotionHumanActionPlan = read({
        type: "sampled",
        options: [["root"], ["head"]],
        select: (second: number): number => {
          sampled.push(second);
          return second < 1 ? 1 : 0;
        },
      });
      assert.deepEqual(
        sampled,
        [],
        "sampled dependencies remain idle during composition",
      );
      fixed.preparePosture!(["leftArm"])(0.75);
      const sample: IAutoMovieMotionHumanActionPlan.Read =
        varying.preparePosture!(["leftArm"]);
      sample(0.25);
      sample(0.75);
      sample(1.5);
      assert.deepEqual(
        demands,
        [["root"], ["leftArm"], ["head"], ["root"]],
        "fixed and sampled dependencies keep their declared demand",
      );
      assert.deepEqual(
        sampled,
        [0.75, 1.5],
        "sampled dependencies own the evaluated second",
      );
    },
  );

  test(
    "retains simultaneous event identities and receipts only explicit contacts",
    () => {
      const clock: IAutoMovieMotionClock = motionClock(4, [
        { name: "release", time: 3 },
        { name: "depart", time: 1 },
        { name: "signal", time: 1 },
      ]);
      const posture: IAutoMovieMotionHumanPosture = {
        root: { x: 0, y: 0, z: 0 },
        yaw: 0,
        pitch: 0,
        roll: 0,
        joints: {},
        limbs: {},
      };
      const base: IAutoMovieMotionHumanActionPlan = humanBaseStill(4, posture);
      const unmarked: IAutoMovieMotionHumanActionPlan = admittedPlan({
        base,
        clock,
        primitives: [],
      });
      const marked: IAutoMovieMotionHumanActionPlan = admittedPlan({
        base,
        clock,
        primitives: [],
        contact: "signal",
      });
      assert.deepEqual(
        unmarked.events,
        [
          { name: "depart", time: 1 },
          { name: "signal", time: 1 },
          { name: "release", time: 3 },
        ],
        "both event identities appear at the same action second",
      );
      assert.ok(
        marked.contact === "signal" && unmarked.contact === undefined,
        "only the explicitly named optional contact becomes a receipt",
      );
    },
  );
});
