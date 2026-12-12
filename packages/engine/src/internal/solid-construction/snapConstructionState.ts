import type {
  IAutoMovieConstructionState,
  IAutoMovieSolidBody,
  IAutoMovieSolidCycle,
} from "@automovie/interface";

import { solidCycleCopy } from "../solid-cycle/solidCycleCopy";

export function snapConstructionState(
  body: IAutoMovieSolidBody.IBody,
  state: IAutoMovieConstructionState.IState,
): IAutoMovieConstructionState.ISnapshot {
  return {
    faces: body.faces.length,
    cycles: body.faces.map(
      (f: IAutoMovieSolidBody.IFace): IAutoMovieSolidCycle.ICycle[] =>
        f.cycles.map(solidCycleCopy),
    ),
    inverted: body.faces.map(
      (f: IAutoMovieSolidBody.IFace): boolean | undefined => f.inverted,
    ),
    positions: body.mesh.positions.length,
    coordinates: body.mesh.coordinates.length,
    indices: body.mesh.indices.length,
    owners: body.mesh.owners.length,
    blends: body.blends.length,
    names: new Set(state.faces.keys()),
    chainList: state.chainList.length,
    chainSurfaces: state.chainSurfaces.length,
    blendSurfaces: state.blendSurfaces.length,
    profiles: state.profiles?.length ?? 0,
    profileEnds: state.profileEnds?.length ?? 0,
    fairs: state.fairs?.length ?? 0,
    joins: state.joins.length,
    trims: state.trims.length,
  };
}
