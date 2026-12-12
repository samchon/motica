/** The persistent collision world's work over one placed-scene inspection. */
export interface ICollisionSyncFrame {
  /** Milliseconds in `syncPersistentCollisionWorld`. */
  syncMs: number;
  /** Milliseconds in `createPersistentCollisionWorld`, a cold build or a rebuild. */
  createMs: number;
  /** Milliseconds in `observePersistentLayerCollisions`. */
  observeMs: number;
  /** Calls of `syncPersistentCollisionWorld`. */
  syncs: number;
  /** Calls of `createPersistentCollisionWorld`. */
  creates: number;
  /** Calls of `observePersistentLayerCollisions`. */
  observes: number;
  /** Proxies the last sync marked dirty, as the last observe read them. */
  dirtyProxies: number;
  /** Broadphase pairs cached after the last observe. */
  livePairs: number;
  /** The world's proxies at the last observe. */
  proxies: number;
}
