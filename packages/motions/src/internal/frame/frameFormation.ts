import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanFrame,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { humanFrameTurn } from "../reference-frames/humanFrameTurn";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";

/**
 * Lay out places for a group on the floor: a line, a column, a circle, an
 * arc or a grid of `count` places around a centre, each place's +Z its
 * facing.
 */
export function frameFormation(props: IAutoMovieMotionHumanFrame.IFormation): IAutoMovieResult<IAutoMovieRigidTransform[], IAutoMovieMotionError, null> {
  const size: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange(
    "count", props.count, { kind: "range", minimum: 1, maximum: null, unit: "", whole: true },
  );
  const gap: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange(
    "spacing", props.spacing, { kind: "range", minimum: 0, maximum: null, unit: "m", open: "minimum" },
  );
  if (!size.success || !gap.success)
    return {
      success: false,
      value: null,
      errors: [...(size.success ? [] : size.errors), ...(gap.success ? [] : gap.errors)],
    };
  const count: number = size.value;
  const spacing: number = gap.value;
  const heading: number = props.heading ?? 0;
  const round: boolean = props.shape === "circle" || props.shape === "arc";
  const facing: "heading" | "center" | "outward" =
    props.facing ?? (round ? "center" : "heading");
  const frame: IAutoMovieMotionHumanFrame.IFloor = AutoMovieMotionHumanFrame.floor(
    props.center,
    heading,
  );
  // A place at a local offset, facing by its bearing from the centre.
  function put(
    local: IAutoMovieVector3,
    bearing: number,
  ): IAutoMovieRigidTransform {
    const yaw: number =
      facing === "heading"
        ? heading
        : facing === "outward"
          ? bearing
          : bearing + 180;
    return {
      position: frame.point(local),
      rotation: humanFrameTurn(yaw),
    };
  }
  if (round) {
    const span: number = props.shape === "circle" ? 360 : (props.span ?? 180);
    const gaps: number =
      props.shape === "circle" ? count : Math.max(1, count - 1);
    const step: number = span / gaps;
    const radius: number =
      props.radius ?? spacing / ((step * Math.PI) / 180);
    return { success: true, value: Array.from({ length: count }, (_: unknown, i: number): IAutoMovieRigidTransform => {
      const angle: number =
        props.shape === "circle"
          ? step * i
          : count === 1
            ? 0
            : -span / 2 + step * i;
      // A positive yaw turns toward the frame's left (+x), as a heading does.
      const radians: number = (angle * Math.PI) / 180;
      return put(
        {
          x: radius * Math.sin(radians),
          y: 0,
          z: radius * Math.cos(radians),
        },
        heading + angle,
      );
    }) };
  }
  const columns: number =
    props.shape === "line"
      ? count
      : props.shape === "column"
        ? 1
        : (props.columns ?? Math.ceil(Math.sqrt(count)));
  const rows: number = Math.ceil(count / columns);
  return { success: true, value: Array.from({ length: count }, (_: unknown, i: number): IAutoMovieRigidTransform => {
    const row: number = Math.floor(i / columns);
    const column: number = i % columns;
    return put(
      {
        x: ((columns - 1) / 2 - column) * spacing,
        y: 0,
        z: ((rows - 1) / 2 - row) * spacing,
      },
      heading,
    );
  }) };
}
