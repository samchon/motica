import {
  AutoMovieEngineLoftJet,
  AutoMovieEngineSolidVector,
} from "@automovie/engine";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieGeometryError,
  IAutoMovieHumanBodyStrip,
  IAutoMovieLoftChain,
  IAutoMovieResult,
} from "@automovie/interface";

import { HumanBodyStripH } from "./HumanBodyStripH";
import { humanBodyStripArc } from "./humanBodyStripArc";
import { humanBodyStripSurface } from "./humanBodyStripSurface";

/**
 * First and second derivatives of a chain at its end along its station,
 * outward and by arc length: from its jet where it carries one, otherwise
 * from one-sided differences into the chain.
 */
export function humanBodyStripStation(
  chain: IAutoMovieLoftChain,
  end: number,
  u: number,
  outward: number,
  p0: AutoMovieVector3Tuple,
): IAutoMovieResult<IAutoMovieHumanBodyStrip.IAcross, IAutoMovieGeometryError, null> {
  const warnings: IAutoMovieGeometryError[] = [];
  if (AutoMovieEngineLoftJet.carries(chain)) {
    const j: ReturnType<typeof AutoMovieEngineLoftJet.at> = AutoMovieEngineLoftJet.at(chain, end, u);
    if (j.warnings !== undefined) warnings.push(...j.warnings);
    if (!j.success) return { ...j, warnings };
    return {
      success: true,
      warnings,
      value: humanBodyStripArc(
        AutoMovieEngineSolidVector.scale(j.value.s, outward),
        j.value.ss,
      ),
    };
  }
  const one: ReturnType<typeof humanBodyStripSurface> = humanBodyStripSurface(
    chain,
    end - outward * HumanBodyStripH,
    u,
  );
  if (one.warnings !== undefined) warnings.push(...one.warnings);
  if (!one.success) return { ...one, warnings };
  const two: ReturnType<typeof humanBodyStripSurface> = humanBodyStripSurface(
    chain,
    end - 2 * outward * HumanBodyStripH,
    u,
  );
  if (two.warnings !== undefined) warnings.push(...two.warnings);
  if (!two.success) return { ...two, warnings };
  const p1: AutoMovieVector3Tuple = one.value;
  const p2: AutoMovieVector3Tuple = two.value;
  const value: ReturnType<typeof humanBodyStripArc> = humanBodyStripArc(
    AutoMovieEngineSolidVector.scale(
      AutoMovieEngineSolidVector.sum(
        AutoMovieEngineSolidVector.scale(p0, 3),
        AutoMovieEngineSolidVector.scale(p1, -4),
        p2,
      ),
      1 / (2 * HumanBodyStripH),
    ),
    AutoMovieEngineSolidVector.scale(
      AutoMovieEngineSolidVector.sum(
        p0,
        AutoMovieEngineSolidVector.scale(p1, -2),
        p2,
      ),
      1 / (HumanBodyStripH * HumanBodyStripH),
    ),
  );
  return { success: true, warnings, value };
}
