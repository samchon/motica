import assert from "node:assert/strict";
import { test } from "vitest";
import type {
  IAutoMovieBuiltEnvironment,
  IAutoMovieServiceNetwork,
  IAutoMovieServiceNode,
} from "@automovie/interface";
import { validateServiceNetwork } from "./validateServiceNetwork";

test("service validation reports only later duplicate declarations in source order", () => {
  const environment: IAutoMovieBuiltEnvironment = {
    version: 1,
    id: "building",
    units: "meter",
    buildings: [{ id: "unit", element: "root", space: "room" }],
    elements: [{
      id: "root",
      kind: "building",
      parent: null,
      transform: {
        translation: { x: 0, y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
        scale: { x: 1, y: 1, z: 1 },
      },
      model: null,
      space: "room",
    }],
    models: [],
    modelReferences: [],
    spaces: [{ id: "room", kind: "room", parent: null, cells: [] }],
    boundaries: [],
    openings: [],
    connectors: [],
    surfaces: [],
    walkable: [],
  };
  const network: IAutoMovieServiceNetwork = {
    version: 1,
    id: "network",
    units: "meter",
    environment: "building",
    systems: [],
    nodes: ["first", "second", "first", "second"].map(
      (id: string): IAutoMovieServiceNode => ({
        id,
        kind: "fixture",
        space: "room",
        element: null,
        position: { x: 0, y: 0, z: 0 },
        ports: [],
        state: null,
        maintenance: null,
      }),
    ),
    segments: [],
    penetrations: [],
    zones: [],
  };
  assert.deepEqual(validateServiceNetwork({
    environment,
    network: { ...network, nodes: network.nodes.slice(0, 2) },
  }), { success: true, value: null });
  assert.deepEqual(validateServiceNetwork({ environment, network }), {
    success: false,
    value: null,
    errors: [
      {
        domain: "constraint",
        kind: "type",
        path: "$input.nodes[2].id",
        expected: 'service node id "first" must be unique',
        reason: 'service node id "first" must be unique',
        fix: "Use a value for $input.nodes[2].id that meets the requirement (service node id \"first\" must be unique)",
        value: "first",
        severity: "error",
      },
      {
        domain: "constraint",
        kind: "type",
        path: "$input.nodes[3].id",
        expected: 'service node id "second" must be unique',
        reason: 'service node id "second" must be unique',
        fix: "Use a value for $input.nodes[3].id that meets the requirement (service node id \"second\" must be unique)",
        value: "second",
        severity: "error",
      },
    ],
  });
});
