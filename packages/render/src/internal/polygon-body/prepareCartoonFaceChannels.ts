import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import type { AutoMovieRenderHumanCartoon } from "../../scene/AutoMovieRenderHumanCartoon";
import type { ICartoonFaceChannels } from "./ICartoonFaceChannels";
import { cartoonCueFinding } from "./cartoonCueFinding";

/** Expand the cue's sided intensities into its bilaterally neutral defaults. */
export function prepareCartoonFaceChannels(
  cue: AutoMovieRenderHumanCartoon.IFaceCue,
  path: string,
): IAutoMovieResult<ICartoonFaceChannels, IAutoMovieMotionError, null> {
  const values: Map<AutoMovieRenderHumanCartoon.ActionUnit, Partial<AutoMovieRenderHumanCartoon.IBilateralMouthIntensity>> = new Map();
  const errors: IAutoMovieMotionError[] = [];
  function admit(
    unit: AutoMovieRenderHumanCartoon.ActionUnit,
    side: AutoMovieRenderHumanCartoon.IUnitIntensity["side"],
    intensity: number,
    channel: string,
  ): void {
    if (!(intensity >= 0 && intensity <= 1)) {
      errors.push(cartoonCueFinding({
        kind: "parameter", axis: "intensity", path: channel, value: intensity,
        expected: "A cartoon action intensity from zero to one.",
        reason: "Cartoon AU intensity must be in [0, 1]",
        fix: "Use a value between zero and one.",
        feasible: { kind: "range", minimum: 0, maximum: 1, unit: "" },
      }, cue.at));
      return;
    }
    const pair: Partial<AutoMovieRenderHumanCartoon.IBilateralMouthIntensity> = values.get(unit) ?? {};
    const sides: readonly ("left" | "right")[] = side === "both" ? ["left", "right"] : [side];
    for (const active of sides) {
      if (pair[active] !== undefined) {
        errors.push(cartoonCueFinding({
          kind: "channel", axis: unit, path: channel, value: intensity,
          expected: "One intensity per action unit and side in a cue.",
          reason: `Cartoon cue repeats ${unit} on the ${active}`,
          fix: "Provide the repeated action and side once.", feasible: null,
        }, cue.at));
      } else pair[active] = intensity;
    }
    values.set(unit, pair);
  }
  for (const [index, { unit, side, intensity }] of (cue.units ?? []).entries())
    admit(unit, side, intensity, `${path}.units[${index}].intensity`);
  for (const [name, intensity] of Object.entries(cue.lips ?? {})) {
    if (intensity === undefined) continue;
    const unit: AutoMovieRenderHumanCartoon.ActionUnit = name as keyof NonNullable<AutoMovieRenderHumanCartoon.IFaceCue["lips"]>;
    const lip: string = `${path}.lips.${name}`;
    if (typeof intensity === "number") admit(unit, "both", intensity, lip);
    else {
      admit(unit, "left", intensity.left, `${lip}.left`);
      admit(unit, "right", intensity.right, `${lip}.right`);
    }
  }
  if (errors.length !== 0) return { success: false, value: null, errors };
  const units: Map<AutoMovieRenderHumanCartoon.ActionUnit, AutoMovieRenderHumanCartoon.IBilateralMouthIntensity> = new Map();
  for (const [unit, { left, right }] of values)
    units.set(unit, { left: left ?? 0, right: right ?? 0 });
  return {
    success: true,
    value: {
      units,
      jaw: {
        opening: cue.jaw?.opening ?? 0,
        protrusion: cue.jaw?.protrusion ?? 0,
        lateralExcursion: cue.jaw?.lateralExcursion ?? 0,
      },
    },
  };
}
