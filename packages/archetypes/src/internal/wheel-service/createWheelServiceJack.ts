import type { IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeWheelService } from "../../vehicles/AutoMovieArchetypeWheelService";
import { WHEEL_SERVICE_SIZE } from "./WHEEL_SERVICE_SIZE";
import { newWheelServiceBuilder } from "./newWheelServiceBuilder";

/** Couple a rigid rack jack's crank, guided column and carried saddle. */
export function createWheelServiceJack(id: string | undefined): AutoMovieArchetype<AutoMovieArchetypeWheelService.JackAffordance, "mass"> {
  const size: typeof WHEEL_SERVICE_SIZE = WHEEL_SERVICE_SIZE;
  const mass: number = 4.8;
  const builder: AutoMovieArchetypeBuilder<AutoMovieArchetypeWheelService.JackAffordance, "mass"> =
    newWheelServiceBuilder<AutoMovieArchetypeWheelService.JackAffordance>("serviceJack", "rack jack", id, mass);
  const housing: AutoMovieArchetypeBuilder.IOptions = { color: "#ad3827", surface: "steel" };
  const steel: AutoMovieArchetypeBuilder.IOptions = { color: "#777f88", surface: "steel" };
  const base: number = 0.02;
  const guideTop: number = 0.183;
  const guideHeight: number = guideTop - base;
  const guideCentre: number = (base + guideTop) / 2;
  const opening: number = 0.048;
  const wall: number = 0.014;
  const housingWidth: number = opening + 2 * wall;
  const wallOffset: number = (opening + wall) / 2;
  builder.box("base", { x: 0.24, y: base, z: 0.2 }, { x: 0, y: base / 2, z: 0 }, housing);
  for (const side of [-1, 1]) {
    builder.box(`guide-x-${side}`, { x: wall, y: guideHeight, z: housingWidth },
      { x: side * wallOffset, y: guideCentre, z: 0 }, housing);
    builder.box(`guide-z-${side}`, { x: opening, y: guideHeight, z: wall },
      { x: 0, y: guideCentre, z: side * wallOffset }, housing);
  }
  const saddleTop: number = size.radius - size.carrierDrop;
  const saddleThickness: number = 0.016;
  const saddleWidth: number = 0.08;
  const postBottom: number = 0.034;
  const postTop: number = saddleTop - saddleThickness;
  builder.box("rack", { x: 0.044, y: postTop - postBottom, z: 0.044 },
    { x: 0, y: (postTop + postBottom) / 2, z: 0 }, steel);
  builder.box("saddle", { x: saddleWidth, y: saddleThickness, z: saddleWidth },
    { x: 0, y: saddleTop - saddleThickness / 2, z: 0 }, steel);
  const crankY: number = 0.154;
  const crankZ: number = 0.063;
  const reach: number = 0.112;
  const handleLength: number = 0.083;
  const pivot: IAutoMovieVector3 = { x: 0, y: crankY, z: crankZ };
  const end: IAutoMovieVector3 = { x: reach, y: crankY, z: crankZ };
  builder.rod("pinion-shaft", 0.011, { x: 0, y: crankY, z: housingWidth / 2 }, pivot, steel);
  builder.rod("crank-arm", 0.008, pivot, end, steel);
  builder.rod("crank-grip", 0.012, end, { x: reach, y: crankY, z: crankZ + handleLength },
    { color: "#26292e", surface: "rubber" });
  const turn: number = 360;
  builder.affordance({ id: "turn", kind: "crank", extent: null, travel: turn, radius: reach,
    parts: ["pinion-shaft", "crank-arm", "crank-grip"],
    frame: AutoMovieArchetypeFrame.facing(pivot, { x: 0, y: 0, z: 1 }, { x: 1, y: 0, z: 0 }) });
  builder.affordance({ id: "handle", kind: "handle", extent: null, grip: "power", symmetry: "round",
    aperture: 0.024, length: handleLength, materialPart: "crank-grip", rides: "turn",
    frame: AutoMovieArchetypeFrame.facing({ x: reach, y: crankY, z: crankZ + handleLength / 2 },
      { x: 1, y: 0, z: 0 }, { x: 0, y: 0, z: 1 }) });
  // A full pinion revolution advances the rack by its pitch circumference.
  // The 80 mm pitch travel is 2π times a 12.7 mm nominal pitch radius.
  builder.affordance({ id: "lift", kind: "slider", extent: null, travel: size.jackRise,
    parts: ["rack", "saddle"], follows: { type: "ratio", id: "turn", ratio: size.jackRise / turn },
    frame: AutoMovieArchetypeFrame.facing({ x: 0, y: postBottom, z: 0 }, { x: 0, y: 0, z: 1 }, { x: 0, y: 1, z: 0 }) });
  builder.affordance({ id: "saddle", kind: "surface", extent: null, width: saddleWidth, depth: saddleWidth,
    materialPart: "saddle", rides: "lift", frame: AutoMovieArchetypeFrame.upright({ x: 0, y: saddleTop, z: 0 }) });
  return builder.build(mass, { rests: "steel" });
}
