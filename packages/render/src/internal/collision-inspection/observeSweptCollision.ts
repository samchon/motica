import { AutoMovieEngineCollision } from "@automovie/engine";
import type {
  IAutoMovieSceneCollision,
  IAutoMovieSweptCapsuleCollision,
} from "@automovie/interface";

import type { IObserveSweptCollisionProps } from "./IObserveSweptCollisionProps";
import { cellAllowance } from "./cellAllowance";
import { contactAllowancesAtLayer } from "./contactAllowancesAtLayer";
import { createCollisionFinding } from "./createCollisionFinding";

/**
 * Check a layer's source-certified motion cells between placed frames.
 *
 * Each cell takes its allowed depth from the layer's whole-part named windows
 * active over the entire closed cell; a window that starts or ends inside the
 * cell defers it, and pairs inside one managed group or declared never
 * colliding by a jointed body are excluded. Two other parts of one jointed
 * body are allowed at least its give. Without
 * certified cells, every deformable body and the layer as a whole disclose
 * their motion between frames as unverified, without holding a required layer
 * back.
 *
 * @param props The layer's cells, windows, parts, clocks, budget and report
 *   sinks.
 */
export function observeSweptCollision(
  props: IObserveSweptCollisionProps,
): void {
  const {
    sweeps,
    allowances,
    parts,
    exclusions,
    give,
    budget,
    key,
    report,
    findings,
  } = props;
  if (sweeps === undefined) {
    // Disclosure of motion no source certified, not an obligation the layer
    // declared, so it never holds a required layer back.
    report(key("sweeps"), "unsupported", "no-certified-motion-cells", false, {
      basis: "swept",
    });
    const disclosed: Set<string> = new Set();
    for (const { group } of parts) {
      if (group?.kind !== "deformable-body" || disclosed.has(group.id))
        continue;
      disclosed.add(group.id);
      report(
        key("sweeps", group.id),
        "unsupported",
        "uncertified-cord-motion",
        false,
        { basis: "swept" },
      );
    }
    return;
  }
  if (sweeps.length === 0) return;
  const groups: Map<string, IAutoMovieSceneCollision.IGroup> = new Map();
  for (const { id, group } of parts)
    if (group !== undefined) groups.set(id, group);
  const cells: Set<string> = new Set();
  for (const interval of sweeps) {
    const paths: [string, string] =
      interval.paths[0] < interval.paths[1]
        ? [interval.paths[0], interval.paths[1]]
        : [interval.paths[1], interval.paths[0]];
    const { startSeconds, endSeconds } = interval.props;
    if (!paths[0].trim() || paths[0] === paths[1])
      throw new Error("Invalid collision motion pair");
    const identity: string = key("sweep", ...paths, String(startSeconds));
    if (cells.has(identity)) throw new Error("Repeated collision motion cell");
    cells.add(identity);
    const location = { paths, basis: "swept" as const };
    const group: IAutoMovieSceneCollision.IGroup | undefined = groups.get(
      paths[0],
    );
    const other: IAutoMovieSceneCollision.IGroup | undefined = groups.get(
      paths[1],
    );
    if (
      group !== undefined &&
      other !== undefined &&
      group.id === other.id &&
      group.kind === other.kind
    ) {
      report(identity, "excluded", group.kind, undefined, location);
      continue;
    }
    if (exclusions.get(paths[0])?.has(paths[1]) === true) {
      report(identity, "excluded", "jointed-body", undefined, location);
      continue;
    }
    const named: number | "split" = cellAllowance(
      contactAllowancesAtLayer(
        allowances,
        props.filmContactAllowances,
        -interval.filmOffset,
        startSeconds,
        endSeconds,
      ),
      paths,
      startSeconds,
      endSeconds,
    );
    // Two parts of one jointed body rest in contact within its give.
    const allowance: number | "split" =
      named === "split" ? named : Math.max(named, give(paths[0], paths[1]));
    if (allowance === "split") {
      report(
        identity,
        "deferred",
        "allowance-boundary-inside-cell",
        undefined,
        location,
      );
      continue;
    }
    const sweep: IAutoMovieSweptCapsuleCollision.IResult =
      AutoMovieEngineCollision.measureSweptCapsuleCollision({
        ...interval.props,
        maxPenetration: allowance,
        maxIntervals: Math.min(interval.props.maxIntervals, budget.sweptCells),
      });
    const measured = sweep.value;
    budget.sweptCells -= measured.compared;
    if (measured.type === "deferred") {
      report(identity, "deferred", measured.reason, undefined, location);
      continue;
    }
    const proxy: boolean =
      measured.type === "proxy" ||
      (measured.type === "clear" && measured.basis === "proxy");
    report(
      identity,
      proxy ? "deferred" : "checked",
      "proxy-motion-only",
      undefined,
      location,
    );
    if (measured.type === "clear") continue;
    findings.push(
      createCollisionFinding(
        identity,
        paths,
        "sweep",
        !proxy,
        measured.separation,
        allowance,
        measured.point,
        {
          time: {
            filmTime: measured.seconds + interval.filmOffset,
            ...(props.shotPath === undefined
              ? {}
              : { shot: { path: props.shotPath, time: measured.seconds } }),
          },
          interval: {
            start: measured.startSeconds + interval.filmOffset,
            end: measured.endSeconds + interval.filmOffset,
          },
        },
      ),
    );
  }
}
