import type { IAutoMovieFluidDomain } from "@automovie/interface";

import type { IFluidReplay } from "./IFluidReplay";
import { active } from "./active";
import { faceSpeed } from "./faceSpeed";
import { overflowedState } from "./overflowedState";

/**
 * Advance a replay from its held step to `ticks` on the Arakawa C grid with
 * upwind continuity, a per-donor positivity limiter and explicit ledgers.
 */
export function advanceFluidReplay(
  domain: IAutoMovieFluidDomain,
  replay: IFluidReplay,
  ticks: number,
): void {
  const columns: number = domain.grid.columns;
  const rows: number = domain.grid.rows;
  const cells: number = columns * rows;
  const dx: number = domain.grid.cellX;
  const dz: number = domain.grid.cellZ;
  const area: number = dx * dz;
  const dt: number = domain.solver.fixedStepDuration;
  const gravity: number = domain.solver.gravity;
  const dry: number = domain.solver.dryDepth;
  const damping: number = 1 + dt * domain.solver.drag;

  const {
    depth,
    velocityX,
    velocityZ,
    fluxX,
    fluxZ,
    donorX,
    donorZ,
    sourceCell,
    drainCell,
    scale,
  } = replay;
  const from: number = replay.step;
  // A failed advance leaves Infinity, so the next read replays from zero.
  replay.step = Infinity;

  for (let index: number = from; index < ticks; ++index) {
    const time: number = index * dt;

    // ---- momentum and upwind flux on the x faces --------------------------
    for (let row: number = 0; row < rows; ++row)
      for (let column: number = 0; column <= columns; ++column) {
        const face: number = row * (columns + 1) + column;
        const left: number = column > 0 ? row * columns + column - 1 : -1;
        const right: number = column < columns ? row * columns + column : -1;
        const speed: number = faceSpeed({
          previous: velocityX[face],
          // An `open` edge is a permanently dry ghost cell at the interior
          // cell's own bed: water spills off the rim, nothing seeps back.
          blocked:
            (left < 0 && domain.boundaries.xMin === "wall") ||
            (right < 0 && domain.boundaries.xMax === "wall") ||
            (left >= 0 && domain.solid[left] === true) ||
            (right >= 0 && domain.solid[right] === true),
          bedBefore: left >= 0 ? domain.bed[left] : domain.bed[right],
          bedAfter: right >= 0 ? domain.bed[right] : domain.bed[left],
          depthBefore: left >= 0 ? depth[left] : 0,
          depthAfter: right >= 0 ? depth[right] : 0,
          dry,
          gravity,
          dt,
          span: dx,
          damping,
        });
        if (Math.abs(speed) === Infinity)
          throw overflowedState(domain.id, index + 1);
        velocityX[face] = speed;
        const donor: number = speed > 0 ? left : speed < 0 ? right : -1;
        donorX[face] = donor;
        fluxX[face] = donor >= 0 ? speed * depth[donor] * dz * dt : 0;
      }

    // ---- momentum and upwind flux on the z faces --------------------------
    for (let row: number = 0; row <= rows; ++row)
      for (let column: number = 0; column < columns; ++column) {
        const face: number = row * columns + column;
        const back: number = row > 0 ? (row - 1) * columns + column : -1;
        const front: number = row < rows ? row * columns + column : -1;
        const speed: number = faceSpeed({
          previous: velocityZ[face],
          blocked:
            (back < 0 && domain.boundaries.zMin === "wall") ||
            (front < 0 && domain.boundaries.zMax === "wall") ||
            (back >= 0 && domain.solid[back] === true) ||
            (front >= 0 && domain.solid[front] === true),
          bedBefore: back >= 0 ? domain.bed[back] : domain.bed[front],
          bedAfter: front >= 0 ? domain.bed[front] : domain.bed[back],
          depthBefore: back >= 0 ? depth[back] : 0,
          depthAfter: front >= 0 ? depth[front] : 0,
          dry,
          gravity,
          dt,
          span: dz,
          damping,
        });
        if (Math.abs(speed) === Infinity)
          throw overflowedState(domain.id, index + 1);
        velocityZ[face] = speed;
        const donor: number = speed > 0 ? back : speed < 0 ? front : -1;
        donorZ[face] = donor;
        fluxZ[face] = donor >= 0 ? speed * depth[donor] * dx * dt : 0;
      }

    // ---- declared sources and drains for this step ------------------------
    sourceCell.fill(0);
    drainCell.fill(0);
    for (const source of domain.sources) {
      if (active(source.start, source.end, time) === false) continue;
      sourceCell[source.row * columns + source.column] += source.flowRate * dt;
    }
    for (const drain of domain.drains) {
      if (active(drain.start, drain.end, time) === false) continue;
      const cell: number = drain.row * columns + drain.column;
      if (domain.bed[cell] + depth[cell] <= drain.sillLevel) continue;
      drainCell[cell] += drain.flowRate * dt;
    }

    // ---- positivity limiter ----------------------------------------------
    for (let row: number = 0; row < rows; ++row)
      for (let column: number = 0; column < columns; ++column) {
        const cell: number = row * columns + column;
        const westFace: number = row * (columns + 1) + column;
        const southFace: number = row * columns + column;
        let outgoing: number = drainCell[cell];
        if (fluxX[westFace] < 0) outgoing -= fluxX[westFace];
        if (fluxX[westFace + 1] > 0) outgoing += fluxX[westFace + 1];
        if (fluxZ[southFace] < 0) outgoing -= fluxZ[southFace];
        if (fluxZ[southFace + columns] > 0)
          outgoing += fluxZ[southFace + columns];
        const held: number = depth[cell] * area;
        scale[cell] = outgoing > held ? held / outgoing : 1;
      }
    for (let face: number = 0; face < fluxX.length; ++face)
      if (donorX[face] >= 0) fluxX[face] *= scale[donorX[face]];
    for (let face: number = 0; face < fluxZ.length; ++face)
      if (donorZ[face] >= 0) fluxZ[face] *= scale[donorZ[face]];

    // ---- the volume ledger ------------------------------------------------
    for (let cell: number = 0; cell < cells; ++cell) {
      drainCell[cell] *= scale[cell];
      replay.drainVolume += drainCell[cell];
      replay.sourceVolume += sourceCell[cell];
    }
    for (let row: number = 0; row < rows; ++row) {
      // A boundary face's donor is the ghost whenever the flow points inward,
      // and a ghost is dry, so a boundary flux is either zero or outward.
      replay.outflowVolume -= fluxX[row * (columns + 1)];
      replay.outflowVolume += fluxX[row * (columns + 1) + columns];
    }
    for (let column: number = 0; column < columns; ++column) {
      replay.outflowVolume -= fluxZ[column];
      replay.outflowVolume += fluxZ[rows * columns + column];
    }

    // ---- continuity --------------------------------------------------------
    for (let row: number = 0; row < rows; ++row)
      for (let column: number = 0; column < columns; ++column) {
        const cell: number = row * columns + column;
        const westFace: number = row * (columns + 1) + column;
        const southFace: number = row * columns + column;
        // Pair opposing fluxes per axis before combining them. This preserves
        // the same grouping under a mirrored face pair; it is not a guarantee
        // that arbitrary rounded inputs or the whole solve remain symmetric.
        const netX: number = fluxX[westFace] - fluxX[westFace + 1];
        const netZ: number = fluxZ[southFace] - fluxZ[southFace + columns];
        const net: number = netX + netZ + (sourceCell[cell] - drainCell[cell]);
        const updated: number = (depth[cell] * area + net) / area;
        if (Math.abs(updated) === Infinity)
          throw overflowedState(domain.id, index + 1);
        depth[cell] = updated > 0 ? updated : 0;
      }
  }
  replay.step = ticks;
}
