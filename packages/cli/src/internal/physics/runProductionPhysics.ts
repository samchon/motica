import {
  AutoMovieEnginePhysicalPlayback,
  AutoMovieEnginePhysicalSimulation,
} from "@automovie/engine";
import type {
  IAutoMoviePhysicalCoupledTargetError,
  IAutoMoviePhysicalPlaybackError,
  IAutoMoviePhysicalSimulation,
  IAutoMoviePhysicalSimulationError,
  IAutoMoviePhysicalSimulationInput,
  IAutoMovieResult,
} from "@automovie/interface";
import { mkdir, realpath, writeFile } from "node:fs/promises";
import * as path from "node:path";

import { importProductionModule } from "../production/imports/importProductionModule";

/** Write a physical playback archive and its descriptive manifest. */
export async function runProductionPhysics(
  root: string,
  args: readonly string[],
): Promise<IAutoMovieResult<
  string,
  IAutoMoviePhysicalCoupledTargetError | IAutoMoviePhysicalPlaybackError | IAutoMoviePhysicalSimulationError,
  IAutoMoviePhysicalSimulation.IPrefix | null
>> {
  const [file, destination, limit, ...extra]: readonly string[] = args;
  if (!file || !destination || extra.length !== 0)
    throw new Error(
      "Usage: automovie physics <input-module.ts> <output.amphys> [maximum-bytes]",
    );
  // Argv carries the byte budget as decimal digits only.
  if (
    limit !== undefined &&
    (!/^[1-9]\d*$/u.test(limit) || Number(limit) > Number.MAX_SAFE_INTEGER)
  )
    throw new Error(
      `Physics maximum-bytes "${limit}" must be a whole number from 1 to ${Number.MAX_SAFE_INTEGER}`,
    );
  const directory: string = await realpath(root);
  const entry: string = await realpath(path.resolve(directory, file));
  const producer: IPhysicsProducer =
    await importProductionModule<IPhysicsProducer>(directory, entry);
  if (typeof producer.createPhysicalInput !== "function")
    throw new Error("Input module must export createPhysicalInput().");
  const input: IAutoMoviePhysicalSimulationInput.IInput =
    await producer.createPhysicalInput();
  const result = await AutoMovieEnginePhysicalSimulation.compute(input);
  if (!result.success) return result;
  const simulation = result.value;
  const archive = await AutoMovieEnginePhysicalPlayback.encode(
    simulation.cache,
    Number(limit ?? 268_435_456),
  );
  if (!archive.success)
    return {
      ...archive,
      value: {
        rate: simulation.cache.rate,
        end: simulation.cache.end,
        frames: simulation.cache.frames,
      },
    };
  const bytes = archive.value;
  const output: string = path.resolve(root, destination);
  const manifest: string = JSON.stringify(
    {
      identity: simulation.cache.identity,
      protocol: simulation.cache.protocol,
      duration: simulation.cache.end,
      rate: simulation.cache.rate,
      bytes: bytes.length,
    },
    null,
    2,
  );
  await mkdir(path.dirname(output), { recursive: true });
  await writeFile(output, bytes);
  await writeFile(`${output}.json`, manifest, "utf8");
  return { success: true, value: manifest };
}

interface IPhysicsProducer {
  createPhysicalInput?: () =>
    | IAutoMoviePhysicalSimulationInput.IInput
    | Promise<IAutoMoviePhysicalSimulationInput.IInput>;
}
