import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeWheelService } from "../../vehicles/AutoMovieArchetypeWheelService";
import { WHEEL_SERVICE_SIZE } from "./WHEEL_SERVICE_SIZE";
import { newWheelServiceBuilder } from "./newWheelServiceBuilder";
import { wheelServiceAxleFrame } from "./wheelServiceAxleFrame";

/** Build the fixed carrier and the concentric mounting faces it locates. */
export function createWheelServiceHub(id: string | undefined): AutoMovieArchetype<AutoMovieArchetypeWheelService.HubAffordance, "mass"> {
  const size: typeof WHEEL_SERVICE_SIZE = WHEEL_SERVICE_SIZE;
  const mass: number = 5;
  const builder: AutoMovieArchetypeBuilder<AutoMovieArchetypeWheelService.HubAffordance, "mass"> =
    newWheelServiceBuilder<AutoMovieArchetypeWheelService.HubAffordance>("wheelHub", "wheel hub", id, mass);
  const carrierX: number = (size.carrierBack + size.carrierFront) / 2;
  const lift: number = size.radius - size.carrierDrop;
  builder.box("carrier", { x: size.carrierFront - size.carrierBack, y: 2 * size.carrierDrop, z: 0.16 },
    { x: carrierX, y: size.radius, z: 0 }, { color: "#505761", surface: "steel" });
  builder.rod("flange", 0.129,
    { x: size.carrierFront, y: size.radius, z: 0 }, { x: 0, y: size.radius, z: 0 },
    { color: "#808994", surface: "steel" });
  builder.rod("pilot", size.pilotRadius,
    { x: 0, y: size.radius, z: 0 }, { x: size.pilotLength, y: size.radius, z: 0 },
    { color: "#a1abb4", surface: "steel" });
  builder.affordance({ id: "mount", kind: "socket", extent: null, radius: size.pilotRadius,
    frame: wheelServiceAxleFrame(0, size.radius), materialPart: "flange" });
  builder.affordance({ id: "fastenerMount", kind: "socket", extent: null,
    frame: wheelServiceAxleFrame(size.pilotLength, size.radius), materialPart: "pilot" });
  builder.affordance({ id: "liftPoint", kind: "socket", extent: null,
    frame: AutoMovieArchetypeFrame.facing({ x: carrierX, y: lift, z: 0 }, { x: 0, y: -1, z: 0 }, { x: 1, y: 0, z: 0 }),
    materialPart: "carrier" });
  return builder.build(mass);
}
