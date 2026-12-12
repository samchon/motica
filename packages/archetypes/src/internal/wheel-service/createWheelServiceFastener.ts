import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import type { AutoMovieArchetypeWheelService } from "../../vehicles/AutoMovieArchetypeWheelService";
import { WHEEL_SERVICE_SIZE } from "./WHEEL_SERVICE_SIZE";
import { appendWheelServiceHex } from "./appendWheelServiceHex";
import { newWheelServiceBuilder } from "./newWheelServiceBuilder";
import { wheelServiceAxleFrame } from "./wheelServiceAxleFrame";

/** Build the central rotating fastener with its carried drive frame. */
export function createWheelServiceFastener(id: string | undefined): AutoMovieArchetype<AutoMovieArchetypeWheelService.FastenerAffordance, "mass"> {
  const size: typeof WHEEL_SERVICE_SIZE = WHEEL_SERVICE_SIZE;
  const mass: number = 0.24;
  const builder: AutoMovieArchetypeBuilder<AutoMovieArchetypeWheelService.FastenerAffordance, "mass"> =
    newWheelServiceBuilder<AutoMovieArchetypeWheelService.FastenerAffordance>("wheelFastener", "wheel fastener", id, mass);
  const front: number = size.fastenerStem + size.fastenerHead;
  builder.rod("stem", 0.015, { x: 0, y: 0, z: 0 }, { x: size.fastenerStem, y: 0, z: 0 },
    { color: "#777f86", surface: "steel" });
  appendWheelServiceHex(builder, "head", size.fastenerRadius, size.fastenerStem, front, "#a5adb4");
  builder.affordance({ id: "mount", kind: "socket", extent: null, frame: wheelServiceAxleFrame(0, 0) });
  builder.affordance({ id: "turn", kind: "crank", extent: null, frame: wheelServiceAxleFrame(0, 0), parts: ["stem", "head"] });
  builder.affordance({ id: "drive", kind: "socket", extent: null, radius: size.fastenerRadius,
    frame: wheelServiceAxleFrame(front, 0), rides: "turn", materialPart: "head" });
  return builder.build(mass);
}
