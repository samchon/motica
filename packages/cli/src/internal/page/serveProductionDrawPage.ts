import type { IncomingMessage, ServerResponse } from "node:http";
import * as path from "node:path";
import { promisify } from "node:util";

import type { AutoMovieCliPage } from "../../page/AutoMovieCliPage";
import type { IFrameTransport } from "./IFrameTransport";
import { createFrameTransport } from "./createFrameTransport";
import { createHumanSkinCachePlugin } from "./createHumanSkinCachePlugin";
import { findAvailableLoopbackPort } from "./findAvailableLoopbackPort";
import { planPageBuildOptions } from "./planPageBuildOptions";
import { planProductionPageViteConfig } from "./planProductionPageViteConfig";
import { writeProductionModulePage } from "./writeProductionModulePage";

/** Build and serve a production draw page with a cleanup handle. */
export async function serveProductionDrawPage(
  props: AutoMovieCliPage.IServeDrawPageInput,
): Promise<AutoMovieCliPage.IServeDrawPageHandle> {
  const vite: IVite = props.vite as IVite;

  // The generated page, in a scratch folder of this process.
  const page: ReturnType<typeof writeProductionModulePage> =
    writeProductionModulePage({
      root: props.root,
      module: props.module,
      kind: "draw",
      title: "draw",
      body: "",
      script: (specifier: string): string =>
        `import { AutoMovieRenderDraw } from "@automovie/render";\nimport { subjects } from ${JSON.stringify(specifier)};\n\nAutoMovieRenderDraw.installAutoMovieDraw(subjects);\n`,
    });
  const scratch: string = page.folder;
  const remove: () => void = page.remove;

  try {
    // The production's configuration, with the generated page as the only input.
    const outDir: string = path.join(scratch, "dist");
    const built: (() => void) | undefined = props.begin?.("vite-build");
    await vite.build({
      ...planProductionPageViteConfig(page),
      base: "./",
      build: {
        outDir,
        emptyOutDir: true,
        ...planPageBuildOptions(),
        reportCompressedSize: false,
        chunkSizeWarningLimit: Number.MAX_SAFE_INTEGER,
        rollupOptions: { input: path.join(scratch, "index.html") },
      },
    });
    built?.();

    const served: (() => void) | undefined = props.begin?.("vite-preview");
    const port: number = await findAvailableLoopbackPort();
    const transport: IFrameTransport = createFrameTransport(port);
    const server: Awaited<ReturnType<IVite["preview"]>> = await vite.preview({
      root: scratch,
      configFile: false,
      base: "./",
      logLevel: "warn",
      clearScreen: false,
      plugins: [
        createHumanSkinCachePlugin(props.root, port),
        {
          name: "automovie-frame-transport",
          configurePreviewServer(previewServer: IVitePreviewServer): void {
            previewServer.middlewares.use(
              "/__automovie/frame",
              transport.middleware,
            );
          },
        },
      ],
      build: { outDir },
      preview: { host: "127.0.0.1", port, strictPort: true, open: false },
    });
    served?.();
    return {
      url: `http://127.0.0.1:${port}/index.html`,
      frameTransport: transport.handle,
      close: async (): Promise<void> => {
        transport.clear();
        server.httpServer.closeAllConnections?.();
        await promisify((done: (error?: Error) => void): void =>
          server.httpServer.close(done),
        )();
        remove();
      },
    };
  } catch (error) {
    remove();
    throw error;
  }
}

/** Structural Vite contract for loading the production's copy at runtime. */
interface IVite {
  build(config: object): Promise<unknown>;
  preview(config: object): Promise<IVitePreviewResult>;
}

interface IVitePreviewServer {
  middlewares: IVitePreviewMiddlewares;
}

interface IVitePreviewMiddlewares {
  use(
    route: string,
    handler: (
      req: IncomingMessage,
      res: ServerResponse,
      next: () => void,
    ) => void,
  ): void;
}

interface IVitePreviewResult {
  resolvedUrls: IVitePreviewResultResolvedUrls | null;
  httpServer: IVitePreviewResultHttpServer;
}

interface IVitePreviewResultResolvedUrls {
  local: string[];
}

interface IVitePreviewResultHttpServer {
  close(callback: (error?: Error) => void): void;
  closeAllConnections?(): void;
}
