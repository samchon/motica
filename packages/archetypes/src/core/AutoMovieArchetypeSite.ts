import type {
  IAutoMovieAffordance,
  IAutoMovieTransform,
} from "@automovie/interface";

import { atSiteArchetype } from "../internal/articulated-placement/atSiteArchetype";
import type { AutoMovieArchetype } from "./AutoMovieArchetype";

/**
 * Reads frames at normalized positions on an affordance's actual extent.
 *
 * A site is named by one or two coordinates from 0 to 1 over the extent the
 * affordance's kind reads:
 *
 * | Kind                             | `u`                                                                            | `v`                                            |
 * | -------------------------------- | ------------------------------------------------------------------------------ | ---------------------------------------------- |
 * | `handle`, `bar`, `ledge`, `rein` | along `+X`, from `-length / 2` to `+length / 2`                                | unused                                         |
 * | `seat`                           | across `+X`, from `-width / 2` to `+width / 2`                                 | from the front edge back along `-Z` to `depth` |
 * | `surface`, `pedal`, `stirrup`    | across `+X`, over `width`                                                      | along `+Z`, over `depth`, both centred         |
 * | `aperture`                       | across `+X`, over `width`                                                      | up `+Y`, from the threshold to `height`        |
 * | `wheel`                          | round the rim from the frame's `+X`, turning about `+Y` by the right-hand rule | unused                                         |
 * | `crank`                          | unused: the one site at `radius` along `+X`                                    | unused                                         |
 *
 * A site keeps the affordance's rotation, except on a `wheel`, where it is a
 * grip on the rim: `+X` along the rim in the turning sense and `+Y` out from
 * the centre, so a hand takes it as it takes a `bar`. An omitted extent
 * component contributes zero offset along its axis. A point contact uses its
 * frame origin.
 */
export namespace AutoMovieArchetypeSite {
  /**
   * Resolves a normalized contact position within the current affordance.
   *
   * @param archetype The name a refusal carries.
   * @param affordance The affordance, at its current frame.
   * @param u The first finite numeric coordinate from zero to one. Defaults to
   *   0.5.
   * @param v The second finite numeric coordinate from zero to one. Defaults to
   *   0.5.
   * @returns The site's frame in the space the affordance's frame is in.
   * The failure reports these input findings. When a coordinate lies outside 0 to 1.
   */
  export function at(
    archetype: string,
    affordance: IAutoMovieAffordance,
    u: number | undefined = undefined,
    v: number | undefined = undefined,
  ): AutoMovieArchetype.IAdmission<IAutoMovieTransform> {
    return atSiteArchetype(archetype, affordance, u, v);
  }
}
