import vinext from "vinext";
import { defineConfig } from "vite";
import hostingConfig from "./.openai/hosting.json";
import { readExecutionProfile } from "./scripts/execution-profile.mjs";
import { configureToolEnvironment } from "./scripts/tool-environment.mjs";
import { sites } from "./scripts/vite/sites-vite-plugin";
import { connectorPreview } from "./scripts/vite/connector-preview-plugin.mjs";
import { fileURLToPath } from "node:url";

// Dil desteği: tarayıcı ve sayfa çizimi (ssr) derlemesinde React JSX çalışma zamanı app/i18n-jsx.ts ile sarılır
// (lib/i18n.ts). Sayfa sunucuda isteğin diliyle çizilir (lib/sayfa-dili.ts; 21 Aralık 2026, İngilizce giriş ekranı HTML'de
// hazır). Sunucu bileşenleri (rsc) değişmez. Sarmalayıcının kendi içe aktarması gerçek modüle gider.
const I18N_JSX = fileURLToPath(new URL("./app/i18n-jsx.ts", import.meta.url));
const i18nJsx = () => ({
  name: "ivme-i18n-jsx",
  enforce: "pre" as const,
  applyToEnvironment: (environment: { name: string }) => environment.name === "client" || environment.name === "ssr",
  resolveId(id: string, importer?: string) {
    if ((id === "react/jsx-runtime" || id === "react/jsx-dev-runtime") && importer && importer !== I18N_JSX)
      return I18N_JSX;
    return null;
  },
});

const SITE_CREATOR_PLACEHOLDER_DATABASE_ID =
  "00000000-0000-4000-8000-000000000000";

const { d1, r2 } = hostingConfig;

// macOS Seatbelt blocks FSEvents, so Codex previews need polling for HMR.
const isCodexSeatbeltSandbox = process.env.CODEX_SANDBOX === "seatbelt";
const managedLinux = readExecutionProfile() === "managed-linux";

const localBindingConfig = {
  main: "./worker/index.ts",
  compatibility_flags: ["nodejs_compat"],
  d1_databases: d1
    ? [
        {
          binding: d1,
          database_name: "site-creator-d1",
          database_id: SITE_CREATOR_PLACEHOLDER_DATABASE_ID,
        },
      ]
    : [],
  r2_buckets: r2
    ? [
        {
          binding: r2,
          bucket_name: "site-creator-r2",
        },
      ]
    : [],
};

export default defineConfig(async ({ command }) => {
  configureToolEnvironment(process.cwd());

  // Wrangler snapshots its log path while the Cloudflare plugin is imported.
  const { cloudflare } = await import("@cloudflare/vite-plugin");

  return {
    server: {
      ...(managedLinux
        ? { host: "0.0.0.0", allowedHosts: ["terminal.local"] }
        : {}),
      ...(isCodexSeatbeltSandbox
        ? { watch: { useFsEvents: false, usePolling: true } }
        : {}),
    },
    plugins: [
      i18nJsx(),
      vinext(),
      sites({ mockAuth: !managedLinux }),
      connectorPreview(),
      cloudflare({
        viteEnvironment: { name: "rsc", childEnvironments: ["ssr"] },
        inspectorPort: false,
        // Yerel önizlemede yer tutucu bağlamalar; yayın derlemesinde kök dizindeki wrangler.jsonc kullanılır.
        config: {
          ...(command === "serve" ? localBindingConfig : {}),
          ...(command === "serve"
            ? {
                services: [
                  {
                    binding: "CONNECTORS",
                    service: "sites-connector-preview",
                    entrypoint: "ConnectorPreview",
                  },
                ],
              }
            : {}),
        },
        ...(command === "serve"
          ? {
              auxiliaryWorkers: [
                {
                  config: {
                    name: "sites-connector-preview",
                    main: "./scripts/connector-preview/worker.mjs",
                    compatibility_date: "2026-05-15",
                  },
                },
              ],
            }
          : {}),
      }),
    ],
  };
});
