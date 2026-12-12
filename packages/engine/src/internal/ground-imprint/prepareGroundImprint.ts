import type {
  IAutoMovieConstraintError,
  IAutoMovieMotionGround,
  IAutoMovieMotionInterval,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieEngineGroundImprint } from "../../space/AutoMovieEngineGroundImprint";
import { prepareFirstContaining } from "../keyframes/keyframeSearch/prepareFirstContaining";
import type { IGroundImprintBounds } from "./IGroundImprintBounds";
import type { IGroundImprintStamp } from "./IGroundImprintStamp";
import { admitGroundImprintRectangle } from "./admitGroundImprintRectangle";
import { groundImprintStampOverlaps } from "./groundImprintStampOverlaps";
import { prepareGroundImprintGrid } from "./prepareGroundImprintGrid";
import { prepareGroundImprintHistory } from "./prepareGroundImprintHistory";
import { prepareGroundImprintStamp } from "./prepareGroundImprintStamp";
import { readNoGroundImprint } from "./readNoGroundImprint";

/**
 * Permanently lower the sample columns under each admitted press.
 *
 * Positive-depth presses require full compression and disjoint, simple
 * rectilinear XZ outlines. Supply each corner as an integer times the grid
 * spacing. Each outline encloses an interior grid vertex. Boundary vertices
 * keep their original height. Bilinear interpolation blends each lowered
 * vertex with its neighbours. The normal is unknown on the closed outline.
 * Author a wheel track as fixed sections with their own start times.
 *
 * Uniform pressure times compliance gives depth up to the material cap
 * (FHWA NHI-05-037 §4.4, Winkler foundation). That depth prescribes the
 * irreversible column lowering in Sumner, O'Brien and Hodgins 1999 §3.2,
 * in the full-compression case. Presses whose displacement would require
 * further erosion are refused. The displacement slope equals the actual
 * surface slope on level ground.
 *
 * A contact is fully pressed at its start and sunk through its half-open
 * interval. The surface keeps the impression after release. A contact that
 * makes no impression and an unknown contact index both read zero.
 * All seconds share one spatial index. Where footprints touch, the earliest
 * authored press that has started owns the shared edge or corner sample.
 *
 * @param props The support, material and ordered contacts on one clock.
 * @returns Prepared readers or the material and contact errors in input order.
 */
export function prepareGroundImprint(
  props: AutoMovieEngineGroundImprint.IProps,
): IAutoMovieResult.ISuccess<AutoMovieEngineGroundImprint.IPrepared, IAutoMovieConstraintError> | IAutoMovieResult.IFailure<null, IAutoMovieConstraintError> {
  const { compliance, depth, compression, repose, spacing }: AutoMovieEngineGroundImprint.IMaterial =
    props.material;
  const errors: IAutoMovieConstraintError[] = [];
  const report = (
    kind: IAutoMovieConstraintError["kind"],
    path: string,
    value: unknown,
    expected: string,
    reason: string,
    fix: string,
  ): void => {
    errors.push({
      domain: "constraint",
      kind,
      severity: "error",
      path: `$input.${path}`,
      value,
      expected,
      reason,
      fix,
    });
  };
  if (compliance < 0)
    report(
      "range",
      "material.compliance",
      compliance,
      "Nonnegative compliance.",
      "A load must lower the support or leave it unchanged.",
      "Use nonnegative compliance.",
    );
  if (depth < 0)
    report(
      "range",
      "material.depth",
      depth,
      "A nonnegative depth cap.",
      "A negative depth cap would raise the surface under load.",
      "Use a nonnegative depth cap.",
    );
  if (compression < 0 || compression > 1)
    report(
      "range",
      "material.compression",
      compression,
      "A compression fraction from 0 to 1.",
      "Compression is the fraction of displaced volume retained by the material.",
      "Use a compression fraction from 0 to 1.",
    );
  if (repose <= 0 || repose > 90)
    report(
      "range",
      "material.repose",
      repose,
      "A repose angle in (0, 90] degrees.",
      "The angle must allow a positive displacement slope up to vertical.",
      "Use an angle above 0 and at most 90 degrees.",
    );
  if (spacing <= 0)
    report(
      "range",
      "material.spacing",
      spacing,
      "Positive grid spacing.",
      "The grid needs a positive distance between consecutive samples.",
      "Use a positive grid spacing.",
    );
  const materialAdmitted: boolean = errors.length === 0;
  let compressionReported: boolean = false;

  const stamps: IGroundImprintStamp[] = [];
  const acceptedBounds: IGroundImprintBounds = {
    left: Infinity,
    right: -Infinity,
    near: Infinity,
    far: -Infinity,
  };
  const sinks: ((t: number) => number)[] = [];
  const prints: AutoMovieEngineGroundImprint.IPrint[] = [];
  const slope: number =
    repose === 90 ? Infinity : Math.tan((repose * Math.PI) / 180);
  const inverseSpacing: number = 1 / spacing;
  let priorStart: number = 0;
  for (const [index, contact] of props.contacts.entries()) {
    const prefix: string = "contacts[" + index + "]";
    const { start, end, load }: AutoMovieEngineGroundImprint.IContact = contact;
    const before: number = errors.length;
    if (start < priorStart)
      report(
        "temporal",
        prefix + ".start",
        start,
        `A start at or after ${priorStart} seconds.`,
        "The contact starts before the film clock or an earlier authored contact.",
        "Use nonnegative starts in nondecreasing order.",
      );
    if (end <= start)
      report(
        "temporal",
        prefix + ".end",
        end,
        `An end after ${start} seconds.`,
        "The contact interval must have positive duration.",
        "End the contact after its start.",
      );
    if (load < 0)
      report(
        "range",
        prefix + ".load",
        load,
        "A nonnegative normal load.",
        "A press applies compression to the support.",
        "Use a nonnegative normal load.",
      );
    priorStart = Math.max(priorStart, start);
    if (!materialAdmitted || errors.length !== before) continue;
    if (compliance === 0 || depth === 0 || load === 0) {
      sinks.push(readNoGroundImprint);
      continue;
    }
    if (compression !== 1) {
      if (!compressionReported)
        report(
          "physics",
          "material.compression",
          compression,
          "Full compression for loaded imprints.",
          "A positive-depth press needs the material to retain its displaced volume.",
          "Use full compression for loaded imprints.",
        );
      compressionReported = true;
      continue;
    }
    const outline: readonly IAutoMovieVector3[] = contact.outline(start);
    const box: IGroundImprintBounds | null = admitGroundImprintRectangle(
      outline,
      spacing,
    );
    const grid: ReturnType<typeof prepareGroundImprintGrid> =
      box === null ? prepareGroundImprintGrid(outline, spacing) : null;
    const bounds: IGroundImprintBounds | undefined = box ?? grid?.bounds;
    if (bounds === undefined) {
      report(
        "topology",
        prefix + ".outline",
        outline,
        "A simple grid-aligned rectilinear outline enclosing a grid vertex.",
        "The outline cannot define the columns lowered by the press.",
        "Use a simple grid-aligned rectilinear outline with an interior grid vertex.",
      );
      continue;
    }
    const area: number =
      grid?.area ?? (bounds.right - bounds.left) * (bounds.far - bounds.near);
    const penetration: number = Math.min(depth, compliance * (load / area));
    if (penetration === 0) {
      sinks.push(readNoGroundImprint);
      continue;
    }
    const parts: readonly IGroundImprintBounds[] | undefined = grid?.parts;
    const beforePress: number = errors.length;
    // Touching the extent of the earlier presses cannot overlap an interior.
    if (
      !(
        bounds.right <= acceptedBounds.left ||
        acceptedBounds.right <= bounds.left ||
        bounds.far <= acceptedBounds.near ||
        acceptedBounds.far <= bounds.near
      ) &&
      stamps.some((stamp: IGroundImprintStamp): boolean =>
        groundImprintStampOverlaps(stamp, bounds, parts),
      )
    )
      report(
        "topology",
        prefix + ".outline",
        outline,
        "Disjoint imprint interiors.",
        "The outline overlaps the interior of an earlier positive-depth press.",
        "Separate the positive-depth imprint interiors.",
      );
    if (Math.SQRT2 * penetration * inverseSpacing > slope)
      report(
        "physics",
        prefix + ".load",
        load,
        "A displacement slope at or below the material's repose angle.",
        `A ${penetration} m indentation exceeds the repose limit at this grid spacing.`,
        "Reduce penetration or increase spacing or repose.",
      );
    if (errors.length !== beforePress) continue;
    const holds: (t: number) => IAutoMovieMotionInterval | undefined =
      prepareFirstContaining([{ start, end }]);
    sinks.push((t: number): number => holds(t) === undefined ? 0 : penetration);
    if (grid === null)
      stamps.push({
        bounds,
        time: start,
        read: prepareGroundImprintStamp(bounds, inverseSpacing, penetration),
      });
    else
      stamps.push({
        bounds,
        time: start,
        parts: grid.parts,
        read: (x: number, z: number): number => penetration * grid.weight(x, z),
      });
    acceptedBounds.left = Math.min(acceptedBounds.left, bounds.left);
    acceptedBounds.right = Math.max(acceptedBounds.right, bounds.right);
    acceptedBounds.near = Math.min(acceptedBounds.near, bounds.near);
    acceptedBounds.far = Math.max(acceptedBounds.far, bounds.far);
    prints.push({ contact: index, depth: penetration, time: start });
  }

  if (errors.length !== 0) return { success: false, value: null, errors };
  const ground: IAutoMovieMotionGround = props.ground;
  return {
    success: true,
    value: {
      at:
        stamps.length === 0
          ? (): IAutoMovieMotionGround => ground
          : prepareGroundImprintHistory(ground, stamps),
      prints,
      sunk: (contact: number): ((t: number) => number) =>
        sinks[contact] ?? readNoGroundImprint,
    },
  };
}
