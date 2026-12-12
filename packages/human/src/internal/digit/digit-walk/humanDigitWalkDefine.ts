import { AutoMovieEngineSolidVector } from "@automovie/engine";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieHumanDigitWalk,
  IAutoMovieHumanSectionSite,
  IAutoMovieHumanSectionSource,
  IAutoMovieHumanSourceDefinition,
  IAutoMovieHumanWalkPart,
  IAutoMovieGeometryError,
  IAutoMovieViewPart,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanSiteDefinitionOf } from "../../calibration/site-definition/humanSiteDefinitionOf";
import { humanWalkPartSource } from "../../construction/walk-part/humanWalkPartSource";
import { humanBendArcHalf } from "../../kinematics/bend-arc/humanBendArcHalf";
import { humanResultReason } from "../../result/humanResultReason";

/** Prepare the identical original digit, without constructing its raw loft. */
export function humanDigitWalkDefine(
  input: IAutoMovieHumanDigitWalk.IInput,
): IAutoMovieHumanSourceDefinition {
  const bones: number = input.centres.length - 1;
  const quarters: Map<string, [number, number, number, number]> = new Map();
  const quarterJets: Map<
    string,
    NonNullable<IAutoMovieHumanDigitWalk.ISiteLaw["shoulderJets"]>
  > = new Map();
  function box(
    law: IAutoMovieHumanDigitWalk.ISiteLaw,
  ): [number, number, number, number] {
    return [
      law.depth * law.dorsal,
      law.breadth / 2,
      -law.depth * (1 - law.dorsal),
      -law.breadth / 2,
    ];
  }
  function site(
    name: string,
    bone: number,
    share: number,
    law: IAutoMovieHumanDigitWalk.ISiteLaw,
  ): IAutoMovieHumanWalkPart.ISite {
    if (law.shoulders !== undefined) quarters.set(name, law.shoulders);
    if (law.shoulderJets !== undefined) quarterJets.set(name, law.shoulderJets);
    return {
      site: name,
      bone,
      share,
      edges: box(law),
      fullness: {
        type: "shoulder",
        shoulder: law.shoulder,
        ...(law.shoulderJets?.[0] === undefined
          ? {}
          : { jet: law.shoulderJets[0] }),
      },
      ...(law.jets === undefined ? {} : { jets: law.jets }),
    };
  }

  // An attached hand digit consumes the actual parent-derived positive
  // base section; its first shaft keeps the independent measured law.
  const sites: IAutoMovieHumanWalkPart.ISite[] = [];
  if (input.attachment !== undefined)
    sites.push(site("base", 0, 0, input.law("base")));
  for (let b: number = 0; b < bones; b++) {
    sites.push(
      site(
        `shaft ${b}`,
        b,
        b === 0 ? firstShaftShare(input) : 0.5,
        input.law(`shaft ${b}`),
      ),
    );
    sites.push(
      b + 1 < bones
        ? site(`joint ${b + 1}`, b + 1, 0, input.law(`joint ${b + 1}`))
        : site("end", b, 1, input.law("end")),
    );
  }

  // The same radius produces a shorter turn at a smaller anatomical angle.
  const joints: IDefineJoint[] = Array.from(
    { length: bones - 1 },
    (_: unknown, k: number): { half: number } => ({
      half: humanBendArcHalf(
        input.centres[k]!,
        input.centres[k + 1]!,
        input.centres[k + 2]!,
        bendRadius(input.law(`joint ${k + 1}`)),
      ),
    }),
  );
  const preparedResult: IAutoMovieResult<IAutoMovieHumanWalkPart.ISource, IAutoMovieGeometryError, null> =
    humanWalkPartSource({
      name: input.name,
      centres: input.centres,
      joints,
      u: input.dorsal,
      sites,
      ...(input.ranges === undefined ? {} : { ranges: input.ranges }),
      tip: input.tip,

      // Attached hand roots are regular sections. Standalone legacy walks
      // retain their explicit closed-base convention.
      base: input.attachment === undefined,
      order: input.order,
      samples: input.order,
      gap: input.gap,
    });
  if (!preparedResult.success)
    return {
      part: null,
      view: null,
      diagnostics: [
        {
          producer: `walk.${input.name}`,
          level: 2,
          contract: "axis",
          detail: humanResultReason(preparedResult),
        },
      ],
    };
  const prepared: IAutoMovieHumanWalkPart.ISource = preparedResult.value;
  const definition: IAutoMovieHumanSectionSource = prepared.input;
  if (quarters.size > 0) {
    const departures: IAutoMovieViewPart.IQuarters<IAutoMovieViewPart.IOutline> =
      [0, 1, 2, 3].map((q: number): IAutoMovieViewPart.IOutline => {
        const knots: IAutoMovieViewPart.IKnot[] = definition.sites.map(
          (s: IAutoMovieHumanSectionSite): IAutoMovieViewPart.IKnot => {
            if (s.fullness.type !== "shoulder")
              throw new Error(
                "A hand contact requires sourced quarter fullness",
              );
            const owner: IAutoMovieViewPart.IKnot["jet"] = quarterJets.get(
              s.site,
            )?.[0];
            const own: IAutoMovieViewPart.IKnot["jet"] = quarterJets.get(
              s.site,
            )?.[q];
            const jet: IAutoMovieViewPart.IKnot["jet"] =
              owner === undefined || own === undefined
                ? undefined
                : {
                    first:
                      owner.first === null || own.first === null
                        ? null
                        : own.first - owner.first,
                    second:
                      owner.second === null || own.second === null
                        ? null
                        : own.second - owner.second,
                  };
            return {
              site: s.site,
              station: s.station,
              value:
                (quarters.get(s.site)?.[q] ?? s.fullness.shoulder) -
                s.fullness.shoulder,
              ...(jet === undefined ? {} : { jet }),
            };
          },
        );
        const pole: IAutoMovieHumanSectionSource["pole"] = definition.pole;
        if (pole !== undefined && pole.end !== "top")
          knots.unshift({
            site: "bottom pole",
            station: pole.end === "both" ? pole.bottom : pole.station,
            value: knots[0]!.value,
          });
        if (pole !== undefined && pole.end !== "bottom")
          knots.push({
            site: "top pole",
            station: pole.end === "both" ? pole.top : pole.station,
            value: knots.at(-1)!.value,
          });
        return { knots };
      }) as IAutoMovieViewPart.IQuarters<IAutoMovieViewPart.IOutline>;
    return humanSiteDefinitionOf({ ...definition, departures });
  }
  return humanSiteDefinitionOf(definition);
}

/**
 * The farthest corner of the named joint's signed section box bounds every
 * native conic point there. Both measured breadth and asymmetric
 * dorsal/palmar depths contribute, avoiding the half-depth focal-radius
 * equality at the joint centre. This does not bound the varying section or
 * curvature throughout the turn.
 */
function bendRadius(law: IAutoMovieHumanDigitWalk.ISiteLaw): number {
  return Math.hypot(
    Math.max(law.depth * law.dorsal, law.depth * (1 - law.dorsal)),
    law.breadth / 2,
  );
}

/**
 * The attachment's supported skin root lies on the original first bone's
 * proximal extension. Its displacement does not move the measured midpoint
 * between the unchanged joint and first distal joint. Map that datum into the
 * new root-to-first-joint share; standalone callers retain one half. Units
 * cancel, and the source adapter still owns the physical station.
 */
function firstShaftShare(input: IAutoMovieHumanDigitWalk.IInput): number {
  if (input.attachment === undefined) return 0.5;
  const root: AutoMovieVector3Tuple = input.centres[0]!;
  const joint: AutoMovieVector3Tuple = input.attachment.joint;
  const first: AutoMovieVector3Tuple = input.centres[1]!;
  return (
    (AutoMovieEngineSolidVector.distance(joint, root) + AutoMovieEngineSolidVector.distance(first, joint) / 2) / AutoMovieEngineSolidVector.distance(first, root)
  );
}

interface IDefineJoint {
  half: number;
}
