import type {
  IAutoMovieMotionClockPhase,
} from "@automovie/interface";

import { motionClockSequence } from "../phase-clock/motionClockSequence";
import { motionMannerTime } from "../phase-clock/motionMannerTime";
import { TOOL_PERIODS } from "./TOOL_PERIODS";
import { TOOL_STROKE_SPEED } from "./TOOL_STROKE_SPEED";
import type { IToolClockInput } from "./use-tool-clock/IToolClockInput";

/**
 * A tool use's clock: the reach, the cycles and the return, timed by the
 * manner. A cycle is a hammer's, a saw's or a screwdriver's own period
 * (`ToolCycleData.PERIODS`), or a stir's circle at a tool stroke's speed
 * (`ToolCycleData.STROKE_SPEED`); each cycle's first half ends at `ready` or
 * `cycle<k>` and its second at `contact<k>`.
 * Parameter prepared: The plan's prepared values.
 * Parameter filmTime: Film time at the start of the action.
 * Returns: The clock or findings for the rejected intervals.
 */
export function useToolClock(
  prepared: IToolClockInput,
  filmTime?: number,
): ReturnType<typeof motionClockSequence> {
  const { kind, work, travel, cycles, modifiers }: IToolClockInput =
    prepared;
  const period: number =
    kind === "stir"
      ? (2 * Math.PI * work.radius) / TOOL_STROKE_SPEED
      : TOOL_PERIODS[kind];
  const phases: IAutoMovieMotionClockPhase[] = [
    { name: "reaching", duration: travel },
  ];
  for (let k: number = 1; k <= cycles; k++)
    phases.push(
      { name: k === 1 ? "ready" : `cycle${k}`, duration: period / 2 },
      { name: `contact${k}`, duration: period / 2 },
    );
  phases.push({ name: "recover", duration: travel });
  const sequence: ReturnType<typeof motionClockSequence> = motionClockSequence(phases, filmTime);
  if (!sequence.success) return sequence;
  return { ...sequence, value: motionMannerTime(sequence.value, modifiers, { holds: [] }) };
}
