import { humanCalibratedValue } from "../../internal/result/humanCalibratedValue";
import {
  AutoMovieEngineLoftViewFullSource,
  AutoMovieEngineSolidVector,
} from "@automovie/engine";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieConstructionPointSeed,
  IAutoMovieConstructionSeed,
  IAutoMovieHumanF1NativeRoot,
  IAutoMovieLoftViewFullSource,
  IAutoMovieViewPart,
} from "@automovie/interface";

import {
  AutoMovieHumanNativeRadialContact,
} from "../AutoMovieHumanNativeRadialContact";

/*
 * The seeds of the native path's dependent cutters (the nostrils, cut from the nose) once their root or source has changed. A literal
 * unchanged root keeps its original search. Otherwise the cutter is seeded where its declared seed line enters its host's source,
 * derived from both sources (`AutoMovieHumanNativeRadialContact`).
 */
export namespace AutoMovieHumanF1NativeRootContact {
  /*
   * One emitted seed and detached observations of the input prior's source scope.
   */
  export interface IResult {
    /*
     * Closed existing engine search/point input, with one mm-to-m conversion.
     */
    seed: IAutoMovieConstructionSeed;
    /*
     * Source-addressed observations, not proof that Newton finds a contact.
     */
    observation: IAutoMovieHumanF1NativeRoot.ISeedTransport;
  }

  /*
   * The seed of a changed or unchanged dependent cutter on `host`, its host face's own source (the nose for the nostrils).
   */
  export function create(
    spec: IAutoMovieHumanF1NativeRoot.IRootSpec,
    before: IAutoMovieViewPart,
    current: IAutoMovieViewPart,
    old: IAutoMovieHumanF1NativeRoot.ISeed,
    hostFace: string,
    host: IAutoMovieViewPart,
  ): IResult {
    if (spec.unchanged) {
      const observation: IAutoMovieHumanF1NativeRoot.ISeedTransport = spec.seed(
        before,
        current,
        old,
      );
      if (observation.unchanged)
        return {
          seed: { type: "search", partFace: current.name, hostFace, ...observation.seed },
          observation,
        };
    }
    const source: IAutoMovieLoftViewFullSource.IReader = humanCalibratedValue(AutoMovieEngineLoftViewFullSource.create(
      current,
    ));
    const oldSource: IAutoMovieLoftViewFullSource.IReader = humanCalibratedValue(AutoMovieEngineLoftViewFullSource.create(
      before,
    ));
    if (host.name !== hostFace)
      throw new Error("named contact host source identity mismatch");
    return derived(current, source, oldSource, old, hostFace, host);
  }

  /*
   * The seed where the cutter's declared seed line, its phase over its material window shares, enters the host source.
   */
  function derived(
    current: IAutoMovieViewPart,
    source: IAutoMovieLoftViewFullSource.IReader,
    oldSource: IAutoMovieLoftViewFullSource.IReader,
    old: IAutoMovieHumanF1NativeRoot.ISeed,
    hostFace: string,
    host: IAutoMovieViewPart,
  ): IResult {
    if (old.from < 0 || old.to > 1 || old.to <= old.from)
      throw new Error("cutter seed window must be ordered");
    const hostSource: IAutoMovieLoftViewFullSource.IReader = humanCalibratedValue(AutoMovieEngineLoftViewFullSource.create(
      host,
    ));
    const span: number = source.domain[1] - source.domain[0];
    const found: AutoMovieHumanNativeRadialContact.IResult = AutoMovieHumanNativeRadialContact.seed(
      (s: number): readonly number[] => humanCalibratedValue(source.point(s, old.phase)),
      source.domain[0] + old.from * span,
      source.domain[0] + old.to * span,
      {
        at: (s: number) => host.axis.at(s),
        point: (s: number, t: number): readonly number[] =>
          humanCalibratedValue(hostSource.point(s, t)),
        domain: hostSource.domain,
      },
    );
    const seed: IAutoMovieConstructionPointSeed = {
      type: "point",
      partFace: current.name,
      hostFace,
      part: { station: found.part / 1000, phase: old.phase },
      host: { station: found.host[0] / 1000, phase: found.host[1] },
    };
    const original: AutoMovieVector3Tuple = humanCalibratedValue(oldSource.point(
      found.part,
      old.phase,
    ));
    return {
      seed,
      observation: {
        seed: { ...old },
        unchanged: false,
        pointSeed: seed,
        controls: [
          {
            original: [found.part, old.phase],
            actual: [found.part, old.phase],
            target: found.target,
            point: found.point,
            residual: AutoMovieEngineSolidVector.sub(found.point, found.target),
            sourceClock: null,
          },
          {
            original: [found.part, old.phase],
            actual: [found.part, old.phase],
            target: original,
            point: found.point,
            residual: AutoMovieEngineSolidVector.sub(found.point, original),
            sourceClock: null,
          },
        ],
        qualification: "derived radial seed: the cutter's declared seed line (phase, material window shares) entering the host source's star-shaped sections about its straight path; first control residual = part point minus host chart point, second = current minus original cutter point at the same material coordinate; convergence/contact remains independently observed",
      },
    };
  }
}
