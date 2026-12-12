import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeWheelService } from "../../vehicles/AutoMovieArchetypeWheelService";
import { WHEEL_SERVICE_SIZE } from "./WHEEL_SERVICE_SIZE";
import { appendWheelServiceRing } from "./appendWheelServiceRing";
import { newWheelServiceBuilder } from "./newWheelServiceBuilder";
import { wheelServiceAxleFrame } from "./wheelServiceAxleFrame";

/** Build an independently carried wheel with a clear axial bore. */
export function createWheelServiceWheel(id: string | undefined): AutoMovieArchetype<AutoMovieArchetypeWheelService.WheelAffordance, "mass"> {
  const size: typeof WHEEL_SERVICE_SIZE = WHEEL_SERVICE_SIZE;
  const mass: number = 18;
  const builder: AutoMovieArchetypeBuilder<AutoMovieArchetypeWheelService.WheelAffordance, "mass"> =
    newWheelServiceBuilder<AutoMovieArchetypeWheelService.WheelAffordance>("serviceWheel", "detachable wheel", id, mass, "composite");
  // The 24 sides leave a 2.8 mm sagitta over the stock tyre radius and
  // retain exact cardinal support and grip locations.
  const sides: number = 24;
  appendWheelServiceRing(builder, "tyre", [
    { x: size.rimRadius, y: 0 },
    { x: size.radius - size.shoulder, y: 0 },
    { x: size.radius, y: size.shoulder },
    { x: size.radius, y: size.width - size.shoulder },
    { x: size.radius - size.shoulder, y: size.width },
    { x: size.rimRadius, y: size.width },
  ], size.radius, sides, { color: "#242528", surface: "rubber" });
  appendWheelServiceRing(builder, "rim", [
    { x: size.boreRadius, y: 0 },
    { x: size.rimRadius, y: 0 },
    { x: size.rimRadius, y: 0.054 },
    { x: size.boreRadius, y: 0.025 },
  ], size.radius, sides, { color: "#7f8a96", surface: "steel" });
  builder.affordance({ id: "mount", kind: "socket", extent: null, radius: size.boreRadius,
    frame: wheelServiceAxleFrame(0, size.radius) });
  for (const [grip, side] of [["gripLeft", 1], ["gripRight", -1]] as const) {
    const part: number = side > 0 ? sides / 4 : 3 * sides / 4;
    builder.affordance({
      id: grip,
      kind: "handle",
      extent: null,
      grip: "hook",
      symmetry: "none",
      aperture: 2 * size.shoulder,
      length: 0.075,
      materialPart: `tyre-${part}`,
      frame: AutoMovieArchetypeFrame.facing(
        { x: size.width - size.shoulder, y: size.radius, z: side * size.radius },
        { x: 0, y: 0, z: side },
        { x: 0, y: 1, z: 0 },
      ),
    });
  }
  return builder.build(mass, { rests: "rubber" });
}
