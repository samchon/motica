import { AutoMovieEngineMath } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanClimbStairs,
  IAutoMovieMotionHumanClimbStairsFlight,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanPerformance,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanChain } from "../../chain/AutoMovieMotionHumanChain";
import { prepareHumanFootSockets } from "../../internal/foot-support/prepareHumanFootSockets";
import { standFootprints } from "../../internal/foot-support/standFootprints";
import { prepareHumanAuditLattice } from "../../internal/motion-audit-timing/prepareHumanAuditLattice";
import { prepareHumanFrameLocal } from "../../internal/reference-frames/prepareHumanFrameLocal";
import { admitStairCount } from "../../internal/stair-contact/admitStairCount";
import {
  prepareClimbStairsFlightFlight,
} from "../../internal/stair-contact/prepareClimbStairsFlightFlight";
import {
  prepareClimbStairsFlightSurface,
} from "../../internal/stair-contact/prepareClimbStairsFlightSurface";
import { AutoMovieMotionHumanTerrain } from "../../terrain/AutoMovieMotionHumanTerrain";
import type { IMotionCaptureCase } from "../internal/IMotionCaptureCase";
import { FamilyCaseKit } from "./FamilyCaseKit";
import type { IStairsCasesSocket } from "./internal/IStairsCasesSocket";
import { everydayVerdicts } from "./internal/everydayVerdicts";
import { stairsCaseBoxes } from "./internal/stairsCaseBoxes";

/*
 * Capture cases of the stairs family: a four-tread flight of 170 mm risers and
 * 280 mm treads (2010 ADA 504.2), climbed up step over step, down step over
 * step, and up step by step, each from quiet standing before the first nosing.
 *
 * Every case reports foot slip at most 5 mm and no range-of-motion overshoot.
 * Beyond that, on the displayed sole sockets (heel, ball, toe) against the
 * flight's surface:
 *
 * - Every swinging foot's sockets clear each nosing line they pass over by at
 *   least 20 mm (the issue's provisional toe clearance);
 * - No socket ever lies more than 10 mm under the floor, a tread or a riser's top
 *   (decision 11);
 * - A planted foot's lowest socket stays within 5 mm of the surface under it.
 * Parameter bodies: The sweep bodies; `m-average` when absent.
 * Returns: The cases.
 */
export function* stairsCases(
  bodies: readonly string[] = ["m-average"],
): Iterable<IMotionCaptureCase> {
  const out: IMotionCaptureCase[] = [];
  for (const id of bodies) {
    const who: FamilyCaseKit.IBody = FamilyCaseKit.body(id);
    const suffix: string = bodies.length === 1 ? "" : `-${id}`;
    const flights: [string, IAutoMovieMotionHumanClimbStairs.IParams][] = [
      ["up", { count: 4, direction: "up" }],
      ["down", { count: 4, direction: "down" }],
      ["up-step-by-step", { count: 4, direction: "up", pattern: "stepByStep" }],
    ];
    for (const [label, params] of flights) {
      const name: string = `stairs-${label}${suffix}`;
      // Process boundary: a flight that throws is reported as that flight's
      // refusal, and the remaining flights still run.
      try {
        const performance: IAutoMovieMotionHumanPerformance.IView =
          FamilyCaseKit.perform(
            "stairs",
            [{ subject: "a", body: who.body }],
            AutoMovieMotionHumanChain.subject("a").play({
              name: "climbStairs",
              template: AutoMovieMotionHumanTerrain.climbStairs,
              params,
            }).node,
          );
        const segment = performance.segments("a")[0]!;
        // The flight the climb planned on: its nosing distance is the default
        // the plan reports when the parameters give none.
        const start: number = Number(
          segment.motion.defaults.find(
            (use: IAutoMovieMotionHumanDefault.IUse): boolean =>
              use.key === "stairs.start",
          )?.value ?? 0,
        );
        // The settled standing the climb reads its flight from: the entry's
        // feet set flat, as `standFootprints` gives the template.
        const footprints: ReturnType<typeof standFootprints> = standFootprints(segment.context);
        if (!footprints.success) {
          out.push(FamilyCaseKit.declined(name, footprints));
          continue;
        }
        const count: ReturnType<typeof admitStairCount> = admitStairCount(params.count);
        if (!count.success) {
          out.push(FamilyCaseKit.declined(name, count));
          continue;
        }
        const resolved: ReturnType<ReturnType<typeof prepareClimbStairsFlightFlight>> =
          prepareClimbStairsFlightFlight(who.body)(footprints.value.standing, params, start, count.value);
        if (!resolved.success) {
          out.push(FamilyCaseKit.declined(name, resolved));
          continue;
        }
        const flight: IAutoMovieMotionHumanClimbStairsFlight.IFlight = resolved.value;
        function planted(side: AutoMovieHumanSide, t: number): boolean {
          return segment.motion.contacts.some(
            (c) =>
              c.part === `${side}Foot` &&
              c.kind === "plant" &&
              t >= segment.offset + c.start * segment.motion.end &&
              t < segment.offset + c.end * segment.motion.end,
          );
        }
        const edges: number[] = Array.from(
          { length: flight.count },
          (_, i: number): number => flight.first + i * flight.tread,
        );
        const surfaceAt: ReturnType<typeof prepareClimbStairsFlightSurface> =
          prepareClimbStairsFlightSurface(flight);
        const toLocal: ReturnType<typeof prepareHumanFrameLocal> =
          prepareHumanFrameLocal(flight.frame);
        const bonesOf: ReturnType<IAutoMovieMotionHumanPerformance.IDisplayedPerformer["prepareBones"]> =
          performance.preparePerformer("a").prepareBones(["leftFoot", "leftToes", "rightFoot", "rightToes"]);
        const soles: Record<
          AutoMovieHumanSide,
          ReturnType<typeof prepareHumanFootSockets>
        > = {
          left: prepareHumanFootSockets(who.body, "left"),
          right: prepareHumanFootSockets(who.body, "right"),
        };
        let nosing: IStairsCasesStance | undefined;
        const crossed: Set<number> = new Set();
        let under: IStairsCasesStance = {
          value: Infinity,
          where: "none",
        };
        let stance: IStairsCasesStance = {
          value: 0,
          where: "none",
        };
        const grid = prepareHumanAuditLattice(0, performance.end, 24);
        const times: number[] = [...new Set([
          ...Array.from({ length: grid.length }, (_value: unknown, i: number): number => grid.at(i)),
          ...segment.motion.contacts.flatMap(({ start, end }): number[] => [
            segment.offset + start * segment.motion.end,
            segment.offset + end * segment.motion.end,
          ]),
        ])].filter((t: number): boolean => t >= 0 && t <= performance.end).sort((a: number, b: number): number => a - b);
        let previousTime: number | undefined;
        const previous: Partial<Record<AutoMovieHumanSide, readonly IStairsCasesSocket[]>> = {};
        for (const t of times) {
          const bones = bonesOf(t);
          for (const side of ["left", "right"] as const) {
            const sockets = soles[side](bones);
            const gaps: readonly IStairsCasesSocket[] = sockets.map((s): IStairsCasesSocket => {
              const local: IAutoMovieVector3 = toLocal(s.point);
              return {
                socket: s.socket,
                y: s.point.y,
                z: local.z,
                gap: s.point.y - surfaceAt(local.z),
              };
            });
            for (const g of gaps)
              if (g.gap < under.value)
                under = {
                  value: g.gap,
                  where: `${side} ${g.socket} at ${t.toFixed(2)} s`,
                };
            if (planted(side, t)) {
              const low: number = Math.min(...gaps.map((g) => g.gap));
              if (Math.abs(low) > stance.value)
                stance = {
                  value: Math.abs(low),
                  where: `${side} at ${t.toFixed(2)} s`,
                };
            } else {
              for (const g of gaps)
                for (const edge of edges)
                  if (Math.abs(g.z - edge) <= 0.02) witness(g.y, edge, side, g.socket, t);
            }
            if (previousTime !== undefined && !planted(side, (previousTime + t) / 2)) {
              const before: number = previousTime;
              for (const [index, current] of gaps.entries()) {
                const past: IStairsCasesSocket = previous[side]![index]!;
                const read = (seconds: number): IAutoMovieVector3 =>
                  toLocal(soles[side](bonesOf(seconds))[index]!.point);
                for (const edge of edges) {
                  for (const line of [edge - 0.02, edge, edge + 0.02]) {
                    const lo: number = Math.min(past.z, current.z);
                    const hi: number = Math.max(past.z, current.z);
                    if (line < lo || line > hi || lo === hi) continue;
                    const root = AutoMovieEngineMath.bracketedRootSearch(
                      (seconds: number): number => read(seconds).z - line,
                      before, t, 1e-6,
                    );
                    if (!root.success || typeof root.value !== "number") continue;
                    if (line === edge) crossed.add(edge);
                    // Check the crossing and its adjacent displayed poses on
                    // both sides of the root bracket's time resolution.
                    for (const seconds of [root.value, Math.max(before, root.value - 1e-6), Math.min(t, root.value + 1e-6)])
                      witness(read(seconds).y, edge, side, current.socket, seconds);
                  }
                }
              }
            }
            previous[side] = gaps;
          }
          previousTime = t;
        }
        function witness(y: number, edge: number, side: AutoMovieHumanSide, socket: IStairsCasesSocket["socket"], t: number): void {
          const top: number = Math.max(surfaceAt(edge - 0.001), surfaceAt(edge + 0.001));
          const value: number = y - top;
          if (nosing === undefined || value < nosing.value)
            nosing = { value, where: `${side} ${socket} at ${t.toFixed(3)} s` };
        }
        const clearance: IStairsCasesStance | undefined = nosing;
        const verdicts: IMotionCaptureCase.IVerdict[] = [
          ...everydayVerdicts.standard(performance, "a", who.body),
          {
            name: "swing sole clears every nosing by 20 mm",
            passed: clearance !== undefined && crossed.size === edges.length && clearance.value >= 0.02,
            detail: crossed.size !== edges.length
              ? `witnessed ${crossed.size} of ${edges.length} nosing crossings`
              : clearance === undefined
                ? "no displayed swing witness"
                : `${(clearance.value * 1000).toFixed(1)} mm, worst ${clearance.where}`,
          },
          {
            name: "no sole socket under the flight by more than 10 mm",
            passed: under.value >= -0.01,
            detail: `${(under.value * 1000).toFixed(1)} mm, worst ${under.where}`,
          },
          {
            name: "planted foot on its surface within 5 mm",
            passed: stance.value <= 0.005,
            detail: `${(stance.value * 1000).toFixed(1)} mm, worst ${stance.where}`,
          },
        ];
        out.push({
          name,
          times: FamilyCaseKit.times(performance, 0.25, [
            [FamilyCaseKit.event(performance, "treadContact1"), "treadContact1"],
            [FamilyCaseKit.event(performance, "arrived"), "arrived"],
          ]),
          performers: [FamilyCaseKit.figure(performance, who.man)],
          boxes: stairsCaseBoxes(flight),
          ...(footprints.warnings === undefined ? {} : { diagnostics: [...footprints.warnings] }),
          verdicts,
        });
      } catch (error) {
        out.push(FamilyCaseKit.refused(name, error));
      }
    }
    // Release this body's performances before the next body is built.
    yield* out.splice(0);
  }
  yield* out;
}

/*
 * The record of `IStairsCasesStance`'s site.
 */
type IStairsCasesStance = { value: number; where: string };
