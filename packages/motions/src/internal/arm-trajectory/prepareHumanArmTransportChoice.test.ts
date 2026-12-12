import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieHumanLimbGoal, IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import {
  prepareHumanArmTransportChoice,
} from "./prepareHumanArmTransportChoice";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";
import { requireMotionValue } from "../test/motions/requireMotionValue";

test(
  "retains an admitted span prefix while trying alternate wrist candidates",
  () => {
    interface ISpan {
      wrist: number;
    }

    interface IBoundSpan extends ISpan {
      choice: string;
    }

    type SpanResult = IAutoMovieResult<ISpan, IAutoMovieMotionError, ISpan | null>;
    function refusal(axis: string): IAutoMovieMotionError {
      return toHumanMotionError({
        kind: "reach",
        axis,
        value: "table",
        reason: "the wrist cannot reach the table",
        fix: "move the table closer",
      });
    }

    const spans: number = 3;
    const family: IAutoMovieHumanLimbGoal.IReadFamily = {
      key: "retained",
      owner: {},
      axes: [{ values: [0, 1], unit: "turn" }],
      at: ([turn]): IAutoMovieHumanLimbGoal => ({
        point: { x: turn!, y: 0, z: 0 },
        bend: { x: 0, y: 1, z: 0 },
      }),
    };
    const trace: string[] = [];
    const screen: IAutoMovieMotionError = refusal("screen");
    const solve: IAutoMovieMotionError = refusal("solve");

    const preferred: ISpan = requireMotionValue(prepare(() => undefined));
    assert.equal(preferred.wrist, 6);
    assert.deepEqual(trace, ["bind 0", "0.0 trial", "0.1 trial", "0.2 trial"]);

    trace.length = 0;
    const alternative: ISpan = requireMotionValue(prepare((turn, span, trial) =>
      turn === 0 && span === 0 && trial ? screen : undefined,
    ));
    assert.equal(alternative.wrist, 7);
    assert.deepEqual(trace, [
      "bind 0",
      "0.0 trial",
      "bind 1",
      "1.0 trial",
      "1.1 trial",
      "1.2 trial",
    ]);

    trace.length = 0;
    const fallback: ISpan = requireMotionValue(prepare(rejectCandidates));
    assert.equal(fallback.wrist, preferred.wrist);
    assert.deepEqual(trace, [
      "bind 0",
      "0.0 trial",
      "0.1 trial",
      "bind 1",
      "1.0 trial",
      "0.1 final",
      "0.2 final",
    ]);

    trace.length = 0;
    const failed: SpanResult = prepare((turn, span, trial) =>
      trial ? rejectCandidates(turn, span, trial) : solve,
    );
    assert.equal(failed.success, false);
    assert.deepEqual(failed.errors, [solve]);
    assert.deepEqual(failed.value, { wrist: 1 });
    assert.deepEqual(trace, [
      "bind 0",
      "0.0 trial",
      "0.1 trial",
      "bind 1",
      "1.0 trial",
      "0.1 final",
    ]);

    const independent: readonly IAutoMovieHumanLimbGoal.IReadFamily[] = [
      family,
      { ...family, key: "pinch" },
      { ...family, key: "landing" },
    ];
    trace.length = 0;
    const changedLanding: IBoundSpan = prepareIndependent(2);
    assert.deepEqual(changedLanding, { choice: "001", wrist: 16 });
    assert.deepEqual(trace, [
      "bind 000",
      "000.0 solve",
      "000.1 solve",
      "000.2 solve",
      "bind 100",
      "100.0 solve",
      "bind 010",
      "010.0 replay",
      "010.1 solve",
      "bind 001",
      "001.0 replay",
      "001.1 replay",
      "001.2 solve",
    ]);

    trace.length = 0;
    const resumed: IBoundSpan = prepareIndependent(1);
    assert.deepEqual(resumed, { choice: "000", wrist: 6 });
    assert.deepEqual(trace, [
      "bind 000",
      "000.0 solve",
      "000.1 solve",
      "bind 100",
      "100.0 solve",
      "bind 010",
      "010.0 replay",
      "010.1 solve",
      "bind 001",
      "000.1 final",
      "000.2 final",
    ]);

    function rejectCandidates(turn: number, span: number, trial: boolean): IAutoMovieMotionError | undefined {
      return trial && span === (turn === 0 ? 1 : 0) ? screen : undefined;
    }

    function prepare(admit: (turn: number, span: number, trial: boolean) => IAutoMovieMotionError | undefined): SpanResult {
      return prepareHumanArmTransportChoice<ISpan>([family], spans, (values) => {
        const turn: number = values[0]![0]!;
        trace.push(`bind ${turn}`);
        return (span, previous, trial): SpanResult => {
          trace.push(`${turn}.${span} ${trial ? "trial" : "final"}`);
          const error: IAutoMovieMotionError | undefined = admit(turn, span, trial);
          if (error !== undefined) return { success: false, value: null, errors: [error] };
          return { success: true, value: { wrist: (previous?.wrist ?? turn) + span + 1 } };
        };
      });
    }

    function prepareIndependent(refusedSpan: number): IBoundSpan {
      return requireMotionValue(prepareHumanArmTransportChoice<IBoundSpan, number>(
        independent,
        spans,
        (values) => {
          const choice: string = values.map(([value]) => value).join("");
          trace.push(`bind ${choice}`);
          return (span, previous, trial, replay, remember) => {
            const stage: string = !trial
              ? "final"
              : replay === undefined ? "solve" : "replay";
            trace.push(`${choice}.${span} ${stage}`);
            if (previous !== undefined) assert.equal(previous.choice, choice);
            if (
              trial && replay === undefined && (
                (choice === "000" && span === refusedSpan) ||
                (choice === "100" && span === 0) ||
                (choice === "010" && span === 1)
              )
            ) return { success: false, value: null, errors: [screen] };
            const wrist: number = replay ??
              ((previous?.wrist ?? 0) + span + 1 + 10 * values[span]![0]!);
            remember?.(wrist);
            return { success: true, value: { choice, wrist } };
          };
        },
        [0, 1, 2],
      ));
    }
  },
);
