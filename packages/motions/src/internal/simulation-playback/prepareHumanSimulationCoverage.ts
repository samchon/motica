import type { IHumanSimulatedPerformer } from "./IHumanSimulatedPerformer";
import type { IHumanSimulationReading } from "./IHumanSimulationReading";

/** Match the window boundaries on the same film clock as the display. */
export function prepareHumanSimulationCoverage(
  reading: IHumanSimulationReading,
  member: IHumanSimulatedPerformer | undefined,
): (t: number) => boolean {
  if (member === undefined) return (): boolean => false;
  const { end, last }: IHumanSimulationReading = reading;
  const start: number = reading.start;
  if (reading.record === null) return (t: number): boolean => start <= t && t <= end;
  return last
    ? (t: number): boolean => start <= t
    : (t: number): boolean => start <= t && t < end;
}
