/**
 * Transform a page's whole import graph on its dev server, then wait
 * until Vite's dependency optimizer has bundled every dependency the graph
 * imports.
 *
 * Vite bundles the dependencies its scanner finds and holds those bundles
 * until the static import crawl has been idle for 50 ms. A dependency the
 * import analysis finds after that rebundles them, and every bundle address a
 * loaded page holds then answers 504 while Vite asks the page to reload over
 * the HMR channel (vite 7.3, `onCrawlEnd` and `throwOutdatedRequest`), which
 * a page served without HMR never hears. Both conditions meet on every cold
 * cache: the scanner records only bare imports, so a dependency reached
 * through a package's `imports` alias, such as render's `#three-addon/*`, is
 * found only by the import analysis; and with no request in flight the crawl
 * ends 50 ms after the server starts, long before Chromium asks for the page.
 * Crawling here finds every static dependency, and the wait lets the
 * optimizer commit them, before the page loads. A late rebundle then reloads
 * nothing: it discards transforms no page holds yet. The page's own requests
 * reuse the transforms the crawl leaves in Vite's module graph. A client
 * transform result carries no import list, so the crawl follows each
 * transformed module's `importedModules`, dynamic imports included. It
 * transforms through `warmupRequest`, as Vite's own pre-transform does, so a
 * module that fails to transform is logged and reaches the page as the
 * error its request returns.
 *
 * @param environment The dev server's client environment.
 * @param url The page script's address on the server.
 */
export async function settleProductionPageDependencies(
  environment: IViteClientEnvironment,
  url: string,
): Promise<void> {
  const optimizer: IViteDependencyOptimizer | undefined =
    environment.depsOptimizer;
  const seen: Set<string> = new Set();
  async function crawl(next: string): Promise<void> {
    if (seen.has(next) || optimizer?.isOptimizedDepUrl(next) === true) return;
    seen.add(next);
    await environment.warmupRequest(next);
    const module: IViteModuleNode | undefined =
      await environment.moduleGraph.getModuleByUrl(next);
    await Promise.all(
      [...(module?.importedModules ?? [])].map(
        (imported: IViteModuleNode): Promise<void> => crawl(imported.url),
      ),
    );
  }
  await crawl(url);
  if (optimizer === undefined) return;
  await optimizer.scanProcessing;
  // Each batch's promise settles once that batch commits, fails or finds the
  // server closed; a commit may leave newer discoveries on a later batch.
  const ended: Set<Promise<void>> = new Set();
  for (;;) {
    const batches: Set<Promise<void>> = new Set(
      Object.values(optimizer.metadata.discovered).flatMap(
        (dependency: IViteDiscoveredDependency): Promise<void>[] =>
          dependency.processing === undefined ||
          ended.has(dependency.processing)
            ? []
            : [dependency.processing],
      ),
    );
    if (batches.size === 0) return;
    await Promise.all(batches);
    for (const batch of batches) ended.add(batch);
  }
}

/** The part of Vite's client `DevEnvironment` the crawl and wait use. */
interface IViteClientEnvironment {
  /** Transform one module, or await its cached or pending transform, logging a failure. */
  warmupRequest(url: string): Promise<void>;

  /** The environment's module graph. */
  moduleGraph: IViteModuleGraph;

  /** The dependency optimizer, absent when optimization is disabled. */
  depsOptimizer?: IViteDependencyOptimizer;
}

/** The part of Vite's `EnvironmentModuleGraph` the crawl reads. */
interface IViteModuleGraph {
  /** The module served at an address, once it is known. */
  getModuleByUrl(url: string): Promise<IViteModuleNode | undefined>;
}

/** The part of Vite's `EnvironmentModuleNode` the crawl reads. */
interface IViteModuleNode {
  /** The module's address on the server. */
  url: string;

  /** The modules it imports, as its transform analyzed them. */
  importedModules: Set<IViteModuleNode>;
}

/** The part of Vite's `DepsOptimizer` the wait reads. */
interface IViteDependencyOptimizer {
  /** Whether an address names a bundle in the optimizer's cache. */
  isOptimizedDepUrl(url: string): boolean;

  /** The cold-start scan, while it runs. */
  scanProcessing?: Promise<void>;

  /** The current metadata; each commit replaces it. */
  metadata: IViteDependencyMetadata;
}

/** The part of Vite's `DepOptimizationMetadata` the wait reads. */
interface IViteDependencyMetadata {
  /** Dependencies found but not yet committed, by import id. */
  discovered: Record<string, IViteDiscoveredDependency>;
}

/** The part of Vite's `OptimizedDepInfo` the wait reads. */
interface IViteDiscoveredDependency {
  /** Its batch's promise: settles when the optimizer run that bundles it commits, fails or finds the server closed. */
  processing?: Promise<void>;
}
