import assert from "node:assert/strict";
import { test } from "vitest";
import type { AutoMovieServiceUnit, IAutoMovieFluidDomain, IAutoMovieLowerWetZoneDrainage, IAutoMovieServiceNetwork } from "@automovie/interface";
import { node } from "../test/engine/serviceFixturesInternal/node";
import { port } from "../test/engine/serviceFixturesInternal/port";
import { serviceNetwork } from "../test/engine/serviceFixturesInternal/serviceNetwork";
import { system } from "../test/engine/serviceFixturesInternal/system";
import { wetZone } from "../test/engine/serviceFixturesInternal/wetZone";
import { lowerWetZoneDrainage } from "./lowerWetZoneDrainage";

// A 2 x 2 lattice of 1 m cells whose bed rises by 0.1 m per cell index.
const DOMAIN: IAutoMovieFluidDomain = {
  version: 1,
  id: "floor",
  units: "meter",
  grid: { columns: 2, rows: 2, cellX: 1, cellZ: 1, origin: { x: 0, y: 0, z: 0 } },
  solver: { fixedStepDuration: 0.0625, gravity: 8, drag: 0, dryDepth: 0, referenceDepth: 0.5, maxSteps: 100 },
  boundaries: { xMin: "wall", xMax: "wall", zMin: "wall", zMax: "wall" },
  bed: [0, 0.1, 0.2, 0.3],
  depth: [0, 0, 0, 0],
  solid: [false, false, false, false],
  sources: [{ id: "authored", column: 0, row: 0, flowRate: 0.001, start: 0, end: null }],
  drains: [],
  sprays: [],
};

function network(unit: AutoMovieServiceUnit = "cubic-meter-per-second"): IAutoMovieServiceNetwork {
  return serviceNetwork({
    id: "n",
    systems: [
      system({ unit }),
      system({ id: "waste", discipline: "drainage", medium: "waste-water", flow: "to-root", root: "gully" }),
      system({ id: "power", discipline: "electrical", medium: "electric-power", unit: "watt" }),
    ],
    nodes: [
      node({
        id: "basin",
        position: { x: 0.5, y: 0.8, z: 1.5 },
        ports: [
          port({ id: "basin-in", unit, demand: 0.002 }),
          port({ id: "lamp", system: "power", medium: "electric-power", unit: "watt", demand: 60 }),
        ],
      }),
      node({
        id: "gully",
        position: { x: 1.5, y: 0, z: 1.5 },
        ports: [port({ id: "gully-out", system: "waste", medium: "waste-water", direction: "out", demand: 0.003 })],
      }),
      node({
        id: "sink",
        space: "hall",
        position: { x: 0.5, y: 0, z: 0.5 },
        ports: [port({ id: "sink-in", unit, demand: 0.001 })],
      }),
    ],
    segments: [],
    penetrations: [],
    zones: [wetZone({ id: "z", drains: ["gully"] })],
  });
}

void test("adds the zone's plumbing inlets as sources and its drains' waste outlets at the bed", (): void => {
  const result: IAutoMovieLowerWetZoneDrainage.IResult = lowerWetZoneDrainage({
    network: network(), domain: DOMAIN, zone: "z",
  });
  assert.equal(result.success, true);
  const lowered: IAutoMovieFluidDomain = result.value;
  assert.deepEqual(lowered.sources, [
    { id: "authored", column: 0, row: 0, flowRate: 0.001, start: 0, end: null },
    { id: "z/basin-in", column: 0, row: 1, flowRate: 0.002, start: 0, end: null },
  ]);
  assert.deepEqual(lowered.drains, [{ id: "z/gully-out", column: 1, row: 1, flowRate: 0.003, sillLevel: 0.3, start: 0, end: null }]);
  assert.deepEqual(DOMAIN.drains, []);
  assert.equal(lowered.sources[0], DOMAIN.sources[0]);
  assert.equal(lowered.bed, DOMAIN.bed);
});

void test("refuses an unknown zone, a non-volumetric inlet and an undeclared drain", (): void => {
  const unknownZone: IAutoMovieLowerWetZoneDrainage.IResult = lowerWetZoneDrainage({ network: network(), domain: DOMAIN, zone: "q" });
  assert.equal(unknownZone.success, false);
  assert.equal(unknownZone.value, null);
  assert.equal(unknownZone.errors[0]?.path, "$input.zone");
  assert.equal(unknownZone.errors[0]?.value, "q");
  assert.match(unknownZone.errors[0]!.reason, /network "n" has no wet zone "q"/);

  const units: IAutoMovieLowerWetZoneDrainage.IResult = lowerWetZoneDrainage({ network: network("watt"), domain: DOMAIN, zone: "z" });
  assert.equal(units.success, false);
  assert.equal(units.value, null);
  assert.deepEqual(units.errors.map(({ path, value }) => ({ path, value })), [
    { path: "$input.network.systems[0].unit", value: "watt" },
    { path: "$input.network.nodes[0].ports[0].unit", value: "watt" },
  ]);
  assert.match(units.errors[0]!.reason, /inlet "basin-in" requires cubic-meter-per-second demand/);

  const missing: IAutoMovieServiceNetwork = { ...network(), zones: [wetZone({ id: "z", drains: ["ghost"] })] };
  const unknownDrain: IAutoMovieLowerWetZoneDrainage.IResult = lowerWetZoneDrainage({ network: missing, domain: DOMAIN, zone: "z" });
  assert.equal(unknownDrain.success, false);
  assert.equal(unknownDrain.value, null);
  assert.equal(unknownDrain.errors[0]?.path, "$input.network.zones[0].drains[0]");
  assert.equal(unknownDrain.errors[0]?.value, "ghost");
  assert.match(unknownDrain.errors[0]!.reason, /cites drain node "ghost"/);
});

void test("reports independent inlet and drain failures without publishing new flows", (): void => {
  const badNetwork: IAutoMovieServiceNetwork = {
    ...network("watt"),
    zones: [wetZone({ id: "z", drains: ["ghost", "gully"] })],
  };
  const result: IAutoMovieLowerWetZoneDrainage.IResult = lowerWetZoneDrainage({ network: badNetwork, domain: DOMAIN, zone: "z" });
  assert.equal(result.success, false);
  assert.equal(result.value, null);
  assert.deepEqual(result.errors.map(({ path, value }) => ({ path, value })), [
    { path: "$input.network.systems[0].unit", value: "watt" },
    { path: "$input.network.nodes[0].ports[0].unit", value: "watt" },
    { path: "$input.network.zones[0].drains[0]", value: "ghost" },
  ]);
  assert.equal(DOMAIN.sources.length, 1);
  assert.equal(DOMAIN.drains.length, 0);
});
