import { admitHumanNumericRange } from "../../../human-refusal-diagnostics/admitHumanNumericRange";

/** Refuse a pitch outside the MIDI range 0 to 127. */
export function midi(axis: string, value: number): ReturnType<typeof admitHumanNumericRange> {
  const whole: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange(axis, value, {
    kind: "range", minimum: 0, maximum: null, unit: "", whole: true,
  });
  if (!whole.success) return whole;
  return admitHumanNumericRange(axis, value, { kind: "range", minimum: 0, maximum: 127, unit: "" });
}
