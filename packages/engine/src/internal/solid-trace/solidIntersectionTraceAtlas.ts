import type {
  IAutoMovieSolidAtlas,
  IAutoMovieSolidHost,
  IAutoMovieSolidSurface,
} from "@automovie/interface";

export function solidIntersectionTraceAtlas(
  host: IAutoMovieSolidHost.IInput,
): IAutoMovieSolidAtlas {
  // An untagged host is read by the surface's own `jet` reader, never by a
  // `faces` member, so a surface carrying `faces: undefined` stays a surface.
  let surface: IAutoMovieSolidSurface;
  if ("type" in host) {
    if (host.type === "atlas") return host.atlas;
    surface = host.surface;
  } else if ("jet" in host) surface = host;
  else return host;
  return {
    name: surface.name,
    faces: [surface],
    kept: () => ({ success: true, value: true }),
    across: () => ({ success: true, value: null }),
  };
}
