import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeWheelService } from "../../vehicles/AutoMovieArchetypeWheelService";
import { WHEEL_SERVICE_SIZE } from "./WHEEL_SERVICE_SIZE";
import { appendWheelServiceHex } from "./appendWheelServiceHex";
import { appendWheelServiceRing } from "./appendWheelServiceRing";
import { newWheelServiceBuilder } from "./newWheelServiceBuilder";
import { wheelServiceAxleFrame } from "./wheelServiceAxleFrame";

/** Build a socket wrench whose six walls leave a real hexagonal recess. */
export function createWheelServiceWrench(id: string | undefined): AutoMovieArchetype<AutoMovieArchetypeWheelService.WrenchAffordance, "mass"> {
  const size: typeof WHEEL_SERVICE_SIZE = WHEEL_SERVICE_SIZE;
  const mass: number = 1.1;
  const builder: AutoMovieArchetypeBuilder<AutoMovieArchetypeWheelService.WrenchAffordance, "mass"> =
    newWheelServiceBuilder<AutoMovieArchetypeWheelService.WrenchAffordance>("lugWrench", "socket wrench", id, mass);
  const bore: number = size.fastenerRadius + size.socketClearance;
  const rear: number = -size.fastenerHead;
  const back: number = 0.008;
  // The bar starts beyond the tyre's outward face when both drive frames mate.
  const elbow: number = size.width - size.pilotLength - size.fastenerStem - size.fastenerHead + 0.045;
  appendWheelServiceRing(builder, "socket-wall", [
    { x: bore, y: rear }, { x: size.socketOuterRadius, y: rear },
    { x: size.socketOuterRadius, y: 0 }, { x: bore, y: 0 },
  ], 0, 6, { color: "#8a939c", surface: "steel" });
  appendWheelServiceHex(builder, "socket-back", size.socketOuterRadius, 0, back, "#8a939c");
  builder.rod("extension", 0.011, { x: back, y: 0, z: 0 }, { x: elbow, y: 0, z: 0 },
    { color: "#a0a8b1", surface: "steel" });
  builder.rod("bar", 0.013, { x: elbow, y: 0, z: 0 }, { x: elbow, y: 0.25, z: 0 },
    { color: "#455261", surface: "steel", round: true });
  builder.affordance({ id: "drive", kind: "socket", extent: null, radius: bore,
    frame: wheelServiceAxleFrame(0, 0), materialPart: "socket-back" });
  builder.affordance({ id: "grip", kind: "handle", extent: null, grip: "power", symmetry: "round",
    aperture: 0.026, length: 0.095, materialPart: "bar",
    frame: AutoMovieArchetypeFrame.facing({ x: elbow, y: 0.185, z: 0 }, { x: 1, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }) });
  return builder.build(mass);
}
