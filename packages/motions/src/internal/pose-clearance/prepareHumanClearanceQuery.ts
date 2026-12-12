import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanClearance,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResolvedBones,
} from "@automovie/interface";

import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { prepareResolveHumanPosture } from "../body-kinematics/prepareResolveHumanPosture";
import type { IExternalSubject } from "./IExternalSubject";
import type { IFramedSubjects } from "./IFramedSubjects";
import type { IHumanClearanceFramedReader } from "./IHumanClearanceFramedReader";
import type { IMeasuredPart } from "./IMeasuredPart";
import type { IMeasuredPlacement } from "./IMeasuredPlacement";
import type { IReadExternalSubject } from "./IReadExternalSubject";
import { findLeastHumanClearance } from "./findLeastHumanClearance";
import { prepareFramedSubjects } from "./prepareFramedSubjects";
import { prepareMeasuredPart } from "./prepareMeasuredPart";
import { preparePartExternal } from "./preparePartExternal";
import { readFramedSubjects } from "./readFramedSubjects";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

/** Prepare signed shape distances in part and subject declaration order. */
export function prepareHumanClearanceQuery(
  context: IAutoMovieMotionHumanActionContext,
  props: Pick<IAutoMovieMotionHumanClearance.IQuery, "parts" | "subjects">,
): (
  posture: IAutoMovieMotionHumanPosture,
  t: number,
) => IAutoMovieResult<readonly IAutoMovieMotionHumanClearance.IDistance[], IAutoMovieMotionError, readonly IAutoMovieMotionHumanClearance.IDistance[] | null> {
  const carriers: readonly AutoMovieHumanoidBone[] =
    context.body.colliders.bones;
  const parts: IMeasuredPart[] = props.parts.map((part) =>
    prepareMeasuredPart(context, part, props.subjects),
  );
  const posed: ReturnType<typeof preparePoseBones> = preparePoseBones(
    context.body,
    carriers,
  );
  const resolve: ReturnType<typeof prepareResolveHumanPosture> =
    prepareResolveHumanPosture(context.body);
  const framed: readonly (IHumanClearanceFramedReader | undefined)[] =
    prepareFramedSubjects(context, props.subjects);
  const readExternal: (readonly (IReadExternalSubject | undefined)[])[] =
    parts.map((part) => preparePartExternal(part, framed));
  return (
    posture: IAutoMovieMotionHumanPosture,
    t: number,
  ): IAutoMovieResult<readonly IAutoMovieMotionHumanClearance.IDistance[], IAutoMovieMotionError, readonly IAutoMovieMotionHumanClearance.IDistance[] | null> => {
    const bones: IAutoMovieResolvedBones = posed(resolve(posture).pose);
    const film: number = context.offset + t;
    const sampled: ReturnType<typeof readFramedSubjects> = readFramedSubjects(framed, film);
    const subjects: IFramedSubjects = sampled.value;
    const errors: IAutoMovieMotionError[] = sampled.success ? [] : [...sampled.errors];
    const rows: IAutoMovieMotionHumanClearance.IDistance[] = [];
    for (const [p, measured] of parts.entries()) {
      const segments: readonly IMeasuredPlacement[] = measured.segments(bones);
      if (segments.length === 0) {
        errors.push(toHumanMotionError({
          kind: "parameter",
          axis: "parts",
          performer: context.subject,
          value: measured.part,
          reason: `the ${measured.part} carries no collider on this body, so it has no distance to measure`,
          fix: "name a bone that carries a collider segment",
        }, film));
        continue;
      }
      for (const [i, subject] of props.subjects.entries()) {
        if (subjects[i] === null) continue;
        const external: IExternalSubject | undefined = readExternal[p]![i]?.(subjects[i]!);
        rows.push({
          part: measured.part,
          subject,
          distance: findLeastHumanClearance(
            segments,
            external?.framed ?? measured.own[i]!(bones),
            i,
            external,
          ),
        });
      }
    }
    return errors.length === 0
      ? { success: true, value: rows, ...(sampled.warnings === undefined ? {} : { warnings: sampled.warnings }) }
      : { success: false, value: rows.length === 0 ? null : rows, errors, ...(sampled.warnings === undefined ? {} : { warnings: sampled.warnings }) };
  };
}
