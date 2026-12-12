import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieServiceNetwork } from "@automovie/interface";


import { serviceSystemReach } from "./serviceSystemReach";

// A -> B -> C on system w; D carries a w port but no run reaches it.
const network = (flow: string, root: string, valve: number | null = null): IAutoMovieServiceNetwork =>
  ({
    id: "n",
    systems: [{ id: "w", flow, root }],
    nodes: [
      { id: "A", state: null, ports: [{ id: "a-out" }] },
      { id: "B", state: valve === null ? null : { name: "valve", opening: valve }, ports: [{ id: "b-in" }, { id: "b-out" }] },
      { id: "C", state: null, ports: [{ id: "c-in" }] },
      { id: "D", state: null, ports: [{ id: "d-in" }] },
    ],
    segments: [
      { system: "w", from: "a-out", to: "b-in" },
      { system: "w", from: "b-out", to: "c-in" },
      { system: "other", from: "c-in", to: "d-in" },
    ],
  }) as unknown as IAutoMovieServiceNetwork;

void test("follows a from-root system downstream and a to-root system upstream", (): void => {
  assert.deepEqual(serviceSystemReach({ network: network("from-root", "A"), system: "w" }), { success: true, value: ["A", "B", "C"] });
  assert.deepEqual(serviceSystemReach({ network: network("from-root", "B"), system: "w" }), { success: true, value: ["B", "C"] });
  assert.deepEqual(serviceSystemReach({ network: network("to-root", "C"), system: "w" }), { success: true, value: ["A", "B", "C"] });
  assert.deepEqual(serviceSystemReach({ network: network("to-root", "B"), system: "w" }), { success: true, value: ["A", "B"] });
});

void test("stops at a closed valve only when asked", (): void => {
  assert.deepEqual(serviceSystemReach({ network: network("from-root", "A", 0), system: "w" }), { success: true, value: ["A", "B", "C"] });
  assert.deepEqual(serviceSystemReach({ network: network("from-root", "A", 0), system: "w", closedValvesBlock: true }), { success: true, value: ["A", "B"] });
});

void test("reaches nothing from an undeclared root and refuses an unknown system", (): void => {
  assert.deepEqual(serviceSystemReach({ network: network("from-root", "Z"), system: "w" }), { success: true, value: [] });
  const result = serviceSystemReach({ network: network("from-root", "A"), system: "x" });
  assert.ok(!result.success);
  assert.equal(result.value, null);
  assert.deepEqual(
    result.errors.map(({ kind, path, value, reason }) => [kind, path, value, reason]),
    [["type", "$service.system", "x", 'service network "n" has no system "x"']],
  );
});
