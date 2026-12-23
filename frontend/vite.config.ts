import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import path from "path";
import tailwindcss from "@tailwindcss/vite";

const CAS_SERVER = "http://127.0.0.1:8000";

export default defineConfig(({ command, isPreview }) => {
  // This secret is available only to the Node development proxy.
  const localToken = command === "serve" && !isPreview
    ? process.env.KMT_LOCAL_DEV_TOKEN
    : undefined;
  if (localToken && !/^[A-Za-z0-9._~-]{32,256}$/.test(localToken)) {
    throw new Error("Invalid local development credential configuration.");
  }

  const basePath = process.env.KMT_BASE_PATH || "/";
  const disablePwa = process.env.KMT_DISABLE_PWA === "true";
  const desktopOrigin = process.env.KMT_DESKTOP_ORIGIN || "";
  if (desktopOrigin && !/^http:\/\/127\.0\.0\.1:\d+$/.test(desktopOrigin)) {
    throw new Error("Invalid KMT_DESKTOP_ORIGIN configuration.");
  }

  return {
    base: basePath,
    define: {
      "import.meta.env.VITE_KMT_LOCAL_AUTO_ACCESS": JSON.stringify(
        localToken ? "enabled" : "disabled"
      ),
      "import.meta.env.VITE_KMT_DISABLE_PWA": JSON.stringify(
        disablePwa ? "true" : "false"
      ),
      "import.meta.env.VITE_KMT_DESKTOP_ORIGIN": JSON.stringify(desktopOrigin),
      ...(desktopOrigin
        ? { "import.meta.env.VITE_KMT_DESKTOP": JSON.stringify("enabled") }
        : {}),
    },
    plugins: [
      tailwindcss(),
      react(),
      VitePWA({
        disable: disablePwa,
        registerType: "autoUpdate",
        injectRegister: disablePwa ? null : "auto",
        includeAssets: ["kuffmath-icon.svg"],
        manifest: {
          name: "KuffMath — Mathematics Workbench",
          short_name: "KuffMath",
          description:
            "Pre-University & University STEM Symbolic CAS and Interactive 2D/3D Mathematics Workbench",
          theme_color: "#0f172a",
          background_color: "#f8fafc",
          display: "standalone",
          orientation: "any",
          start_url: basePath,
          icons: [
            {
              src: "kuffmath-icon.svg",
              sizes: "any",
              type: "image/svg+xml",
              purpose: "any maskable",
            },
          ],
        },
        workbox: {
          mode: "development",
          skipWaiting: true,
          clientsClaim: true,
          globPatterns: ["**/*.{js,css,html,ico,png,svg,woff,woff2,ttf}"],
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
          navigateFallbackDenylist: [/^\/api/, /^\/health/],
          runtimeCaching: [
            {
              urlPattern: ({ url }) =>
                url.pathname.startsWith("/api/") || url.pathname === "/health",
              handler: "NetworkOnly",
            },
          ],
        },
      }),
    ],
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
    server: {
      host: "127.0.0.1",
      port: 5173,
      strictPort: true,
      proxy: {
        "/api": {
          target: CAS_SERVER,
          changeOrigin: true,
          configure(proxy) {
            if (!localToken) return;
            proxy.on("proxyReq", (proxyReq, req) => {
              const host = req.headers.host;
              const origin = req.headers.origin;
              const approvedHost = host === "127.0.0.1:5173" || host === "localhost:5173";
              const loopbackPeer = ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(req.socket.remoteAddress ?? "");
              // Do not forward browser credentials in automatic development mode.
              proxyReq.removeHeader("authorization");
              if (
                approvedHost && loopbackPeer &&
                req.headers["sec-fetch-site"] === "same-origin" &&
                (!origin || origin === `http://${host}`) &&
                req.url?.startsWith("/api/v1/")
              ) {
                proxyReq.setHeader("Authorization", `Bearer ${localToken}`);
              }
            });
          },
        },
        "/health": {
          target: CAS_SERVER,
          changeOrigin: true,
        },
      },
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes("node_modules")) return;
            if (id.includes("three") || id.includes("@react-three")) return "vendor-three";
            if (id.includes("mafs")) return "vendor-mafs";
            if (id.includes("katex")) return "vendor-katex";
            if (id.includes("lucide-react")) return "vendor-icons";
            if (id.includes("/react/") || id.includes("/react-dom/") || id.includes("/scheduler/")) {
              return "vendor-react";
            }
          },
        },
      },
    },
    preview: {
      host: "127.0.0.1",
      port: 4173,
    },
  };
});
