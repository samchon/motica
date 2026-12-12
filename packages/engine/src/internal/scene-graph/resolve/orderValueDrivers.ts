import type {
  IAutoMovieConstraintError,
  IAutoMovieResult,
  IAutoMovieValueDriver,
} from "@automovie/interface";

import { channelKey } from "./channelKey";

/**
 * Order value drivers so each producer precedes the drivers that read its
 * channels.
 *
 * Independent entries use the existing depth-first input order. A dependency
 * cycle throws. The result is a new list of the original descriptors.
 */
export function orderValueDrivers(
  drivers: readonly IAutoMovieValueDriver[],
): IAutoMovieValueDriver[] {
  const result = orderAuthoredValueDrivers(drivers, "$input.drivers");
  if (!result.success) throw new Error(result.errors[0]!.reason);
  return result.value;
}

/** Report the source of a cycle before admitting the value-driver policy. */
export function orderAuthoredValueDrivers(
  drivers: readonly IAutoMovieValueDriver[],
  path: string,
  sourceIndices?: readonly number[],
): IAutoMovieResult<IAutoMovieValueDriver[], IAutoMovieConstraintError> {
  const producers: Map<string, number[]> = new Map();
  for (let index: number = 0; index < drivers.length; ++index)
    for (const key of outputsOf(drivers[index]!)) {
      const previous: number[] | undefined = producers.get(key);
      if (previous === undefined) producers.set(key, [index]);
      else previous.push(index);
    }
  const dependencies: number[][] = drivers.map(
    (driver: IAutoMovieValueDriver, index: number): number[] => {
      const required: Set<number> = new Set();
      for (const key of inputsOf(driver))
        for (const producer of producers.get(key) ?? [])
          if (producer !== index) required.add(producer);
      return [...required].sort(
        (left: number, right: number): number => left - right,
      );
    },
  );
  const color: number[] = new Array<number>(drivers.length).fill(0);
  const order: IAutoMovieValueDriver[] = [];
  const trail: number[] = [];
  const errors: IAutoMovieConstraintError[] = [];
  function visit(index: number): boolean {
    if (color[index] === 2) return true;
    if (color[index] === 3) return false;
    if (color[index] === 1) {
      const cycle: number[] = [...trail.slice(trail.indexOf(index)), index]
        .map((member) => sourceIndices?.[member] ?? member);
      errors.push({
        domain: "constraint",
        kind: "type",
        severity: "error",
        path: `${path}[${sourceIndices?.[index] ?? index}]`,
        value: cycle,
        expected: "Acyclic value-driver dependencies.",
        reason: "driver dependency cycle",
        fix: "Break a driver read/write dependency in the listed cycle.",
      });
      return false;
    }
    color[index] = 1;
    trail.push(index);
    let admitted: boolean = true;
    for (const dependency of dependencies[index]!)
      if (!visit(dependency)) admitted = false;
    trail.pop();
    color[index] = admitted ? 2 : 3;
    if (admitted) order.push(drivers[index]!);
    return admitted;
  }
  for (let index: number = 0; index < drivers.length; ++index) visit(index);
  return errors.length === 0
    ? { success: true, value: order }
    : { success: false, value: order, errors };
}

function trsKeys(node: string, flags: ITrsKeysFlags): string[] {
  const keys: string[] = [];
  if (flags.translation) keys.push(`node:${node}:translation`);
  if (flags.rotation) keys.push(`node:${node}:rotation`);
  if (flags.scale) keys.push(`node:${node}:scale`);
  return keys;
}

function outputsOf(driver: IAutoMovieValueDriver): string[] {
  return driver.type === "copy"
    ? trsKeys(driver.owner, driver)
    : [channelKey(driver.output)];
}

function inputsOf(driver: IAutoMovieValueDriver): string[] {
  return driver.type === "copy"
    ? trsKeys(driver.source, driver)
    : [channelKey(driver.source)];
}

interface ITrsKeysFlags {
  translation: boolean;
  rotation: boolean;
  scale: boolean;
}
