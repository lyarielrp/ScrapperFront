// import path from 'path'
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import tsconfigPaths from "vite-tsconfig-paths";

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // Load env file based on `mode` in the current working directory.
  const env = loadEnv(mode, process.cwd(), "");

  // Check if MSW is enabled - if so, don't proxy API requests
  const useMsw = env.VITE_USE_MSW === "true";

  // Backend FastAPI/Playwright (scraper) — independiente del backend
  // Laravel original de la plantilla. Se accede desde el frontend con
  // prefijo VITE_SCRAPER_API_PREFIX (por defecto "/scraper-api") y aquí
  // lo redirigimos al puerto donde corra el backend Python (por defecto
  // http://localhost:8001). El rewrite elimina el prefijo porque los
  // routers FastAPI exponen rutas en raíz (/bases, /cirbe, etc.).
  const scraperPrefix = env.VITE_SCRAPER_API_PREFIX || "/scraper-api";
  const scraperTarget = env.VITE_SCRAPER_API_TARGET || "http://localhost:8001";

  // Backend FastAPI/SQLite (gestión) — autenticación, cuentas, usuarios,
  // solicitudes. Se accede con prefijo VITE_MANAGEMENT_API_PREFIX (por
  // defecto "/management-api") y lo redirigimos al puerto donde corra el
  // backend de gestión (por defecto http://localhost:8002). Como los
  // routers FastAPI exponen rutas en raíz (/auth, /accounts, /users,
  // /requests, /admin, /catalog) hacemos rewrite eliminando el prefijo.
  const managementPrefix = env.VITE_MANAGEMENT_API_PREFIX || "/management-api";
  const managementTarget = env.VITE_MANAGEMENT_API_TARGET || "http://localhost:8002";

  return {
    plugins: [react(), tsconfigPaths(), tailwindcss()],
    build: {
      sourcemap: false,
    },
    optimizeDeps: {
      // Exclude source files from esbuild scanning to avoid decorator errors
      entries: ["index.html"],
      esbuildOptions: {
        // Tell esbuild to only look at node_modules for pre-bundling
        resolveExtensions: [".js", ".mjs", ".cjs"],
      },
    },
    server: {
      // Only proxy API requests to Laravel backend when MSW is disabled
      // When MSW is enabled, requests stay local and are intercepted by MSW
      proxy: useMsw
        ? undefined
        : {
            "/api": {
              target: "http://localhost:8000",
              changeOrigin: true,
              secure: false,
            },
            [scraperPrefix]: {
              target: scraperTarget,
              changeOrigin: true,
              secure: false,
              rewrite: (path) =>
                path.replace(new RegExp(`^${scraperPrefix}`), ""),
            },
            [managementPrefix]: {
              target: managementTarget,
              changeOrigin: true,
              secure: false,
              rewrite: (path) =>
                path.replace(new RegExp(`^${managementPrefix}`), ""),
            },
          },
    },
  };
});
