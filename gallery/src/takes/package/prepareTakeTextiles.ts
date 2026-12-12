import { AutoMovieEngineSoftBody } from "@automovie/engine";
import type { IAutoMovieError, IAutoMovieResult } from "@automovie/interface";

import { PlaygroundConstraintRefusal } from "../../playground/package/PlaygroundConstraintRefusal";
import type { PlaygroundPerformance } from "../../playground/package/PlaygroundPerformance";
import type { IPlaygroundComposition } from "../../playground/structures/IPlaygroundComposition";
import type { ITake } from "../structures/ITake";

/** Bind each admitted native textile to the frame grid used by the take. */
export function prepareTakeTextiles(
  built: PlaygroundPerformance.IBuilt,
  objects: readonly IPlaygroundComposition.IObject[],
): IAutoMovieResult<ITextileSampler, IAutoMovieError> {
  const errors: IAutoMovieError[] = [];
  const warnings: IAutoMovieError[] = [];
  const readers = (built.textiles ?? []).flatMap(({ subject, soft }) => {
    if (soft === undefined) throw new Error(`No soft domain for ${subject}`);
    const staff = objects.find((object) => object.subject === subject)?.soft?.staff;
    const columns = "lattice" in soft ? soft.lattice.columns : undefined;
    const cordRadius = columns === 1 ? soft.contact?.thickness : undefined;
    if (columns === 1 && cordRadius === undefined) {
      errors.push(PlaygroundConstraintRefusal.finding(
        subject, "soft.contact.thickness", cordRadius,
        `Soft cord ${subject} has no physical radius.`,
        "Supply a physical cord with a contact radius.",
      ));
      return [];
    }
    const prepared = built.performance.soft(subject);
    warnings.push(...(prepared.warnings ?? []));
    if (!prepared.success) errors.push(...prepared.errors);
    const read = prepared.value;
    if (read === null) return [];
    const project = AutoMovieEngineSoftBody.prepareSoftBodySurfaceGeometry(soft);
    const track: ITake.ITextile = {
      subject,
      part: columns === 1 ? "line" : "panel",
      topology: { indices: [], uvs: [] },
      status: "solved",
      frames: [],
      ...(staff === undefined ? {} : { staff }),
      ...(cordRadius === undefined ? {} : { cordRadius }),
    };
    return [{
      track,
      sample(seconds: number): void {
        const step = Math.floor(seconds / soft.solver.fixedStepDuration);
        const { mesh, ...surface } = project({ positions: read(seconds), step });
        if (track.frames.length === 0)
          track.topology = { indices: mesh.indices, uvs: mesh.uvs };
        track.frames.push({ ...surface, mesh: { positions: mesh.positions, normals: mesh.normals } });
      },
    }];
  });
  const value: ITextileSampler = {
    tracks: readers.map(({ track }) => track),
    sample(seconds): void {
      for (const reader of readers) reader.sample(seconds);
    },
  };
  return errors.length === 0
    ? { success: true, value, warnings }
    : { success: false, value, errors, warnings };
}

interface ITextileSampler {
  tracks: ITake.ITextile[];
  sample(seconds: number): void;
}
