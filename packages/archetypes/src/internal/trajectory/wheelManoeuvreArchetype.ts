import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeManoeuvre } from "../../core/AutoMovieArchetypeManoeuvre";
import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";
import type { AutoMovieArchetypeTrajectory } from "../../core/AutoMovieArchetypeTrajectory";
import { admitSpeedManoeuvre } from "./admitSpeedManoeuvre";
import { arcManoeuvreArchetype } from "./arcManoeuvreArchetype";
import { rateManoeuvre } from "./rateManoeuvre";

/** A wheel's files' samples, the pivot flank's first. */
export function wheelManoeuvreArchetype(
  archetype: string,
  wheel: AutoMovieArchetypeManoeuvre.IWheel,
  range: AutoMovieArchetypeManoeuvre.ISpeedRange,
  step: number,
): AutoMovieArchetype.IAdmission<AutoMovieArchetypeTrajectory.ISample[][]> {
  const maximumFiles: number = 2 ** 32 - 1;
  if (wheel.files < 1 || wheel.files > maximumFiles)
    return refuseArchetypeOperation({
      kind: "parameter",
      archetype,
      axis: "files",
      value: wheel.files,
      feasible: { kind: "range", minimum: 1, maximum: maximumFiles, unit: "" },
      reason: `a line of ${wheel.files} files does not wheel`,
      fix: "give a whole number of files",
    });
  const width: number = (wheel.files - 1) * wheel.spacing;
  const rate = rateManoeuvre(archetype, {
    ...wheel,
    radius: wheel.inner,
  });
  if (!rate.success) return rate;
  const speed = admitSpeedManoeuvre(archetype, "inner", wheel.inner, rate.value, range, width);
  if (!speed.success) return speed;
  const files: AutoMovieArchetypeTrajectory.ISample[][] = [];
  const count: number = Math.floor(wheel.files);
  for (let file: number = 0; file < count; ++file) {
    const arc = arcManoeuvreArchetype(
      archetype,
      { ...wheel, radius: wheel.inner + file * wheel.spacing },
      range,
      step,
    );
    if (!arc.success) return arc;
    files.push(arc.value);
  }
  return { success: true, value: files };
}
