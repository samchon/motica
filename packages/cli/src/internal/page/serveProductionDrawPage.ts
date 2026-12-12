import type { IncomingMessage, ServerResponse } from "node:http";

import type { AutoMovieCliPage } from "../../page/AutoMovieCliPage";
import type { IFrameTransport } from "./IFrameTransport";
import { createFrameTransport } from "./createFrameTransport";
import { findAvailableLoopbackPort } from "./findAvailableLoopbackPort";
import { planProductionPageViteConfig } from "./planProductionPageViteConfig";
import { settleProductionPageDependencies } from "./settleProductionPageDependencies";
import { writeProductionModulePage } from "./writeProductionModulePage";

/**
 * Serve a production draw page from the production's Vite dev server, with a
 * cleanup handle.
 *
 * Vite pre-bundles the page's dependencies once with esbuild and keeps them in
 * the page kind's cache until the lockfile, patches or configuration change
 * (Vite, "Dependency Pre-Bundling"), and serves the production's own modules
 * as they are requested. A production build of the same graph costs tens of
 * seconds on every capture and render. Hot module replacement and file
 * watching are off, so an edit made while a render draws never reloads its
 * page. Since the page cannot reload, the address is returned only after the
 * server has transformed the page's static graph and committed its
 * dependency bundles (`settleProductionPageDependencies`).
 */
export async function serveProductionDrawPage(
  props: AutoMovieCliPage.IServeDrawPageInput,
): Promise<AutoMovieCliPage.IServeDrawPageHandle> {
  const vite: IVite = props.vite as IVite;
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
  try {
    const served: (() => void) | undefined = props.begin?.("vite-serve");
    const port: number = await findAvailableLoopbackPort();
    const transport: IFrameTransport = createFrameTransport(port);
    const server: IViteDevServer = await vite.createServer({
      ...planProductionPageViteConfig(page),
      plugins: [
        {
          name: "automovie-frame-transport",
          configureServer(devServer: IViteServerMiddlewareHost): void {
            devServer.middlewares.use(
              "/__automovie/frame",
              transport.middleware,
            );
          },
        },
      ],
      server: {
        host: "127.0.0.1",
        port,
        strictPort: true,
        open: false,
        hmr: false,
        watch: null,
      },
    });
    try {
      const client: IViteDevServerEnvironments["client"] | undefined =
        server.environments?.client;
      if (client === undefined)
        throw new Error(
          `The Vite server in ${props.root} has no client environment. Install the Vite version required by automovie's peer dependencies.`,
        );
      await server.listen();
      await settleProductionPageDependencies(client, `/${page.entryScript}`);
    } catch (error) {
      await server.close();
      throw error;
    }
    served?.();
    return {
      url: `http://127.0.0.1:${port}/${page.entry}`,
      frameTransport: transport.handle,
      close: async (): Promise<void> => {
        transport.clear();
        await server.close();
        page.remove();
      },
    };
  } catch (error) {
    page.remove();
    throw error;
  }
}

/** Structural Vite contract for loading the production's copy at runtime. */
interface IVite {
  createServer(config: object): Promise<IViteDevServer>;
}

interface IViteDevServer {
  listen(): Promise<unknown>;
  close(): Promise<void>;
  environments?: IViteDevServerEnvironments;
}

interface IViteDevServerEnvironments {
  client: Parameters<typeof settleProductionPageDependencies>[0];
}

interface IViteServerMiddlewareHost {
  middlewares: IViteServerMiddlewares;
}

interface IViteServerMiddlewares {
  use(
    route: string,
    handler: (
      req: IncomingMessage,
      res: ServerResponse,
      next: () => void,
    ) => void,
  ): void;
}
