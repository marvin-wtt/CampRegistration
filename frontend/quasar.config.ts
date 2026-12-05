// Configuration for your app
// https://v2.quasar.dev/quasar-cli-vite/quasar-config-file

import { defineConfig } from '#q-app';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import Handlebars from 'handlebars';
import type { Plugin } from 'vite';
import type { PublicConfig, ShellContext } from '@inscriva/common/shell';
// From source: `quasar prepare` runs on install, before common/dist is built.
import { BRAND_SOURCE_COLOR } from '../common/src/brand/index.js';
import { freshPaint } from '@anoyomoose/q2-fresh-paint-core';
import { md3eTheme } from '@anoyomoose/q2-fresh-paint-md3e';

export default defineConfig((ctx) => {
  return {
    // https://v2.quasar.dev/quasar-cli-vite/prefetch-feature
    // preFetch: true,

    // app boot file (/src/boot)
    // --> boot files are part of "main.js"
    // https://v2.quasar.dev/quasar-cli-vite/boot-files
    boot: [
      '~@anoyomoose/q2-fresh-paint-md3e/boot',
      'i18n',
      'language-pack',
      'surveyJS',
      'notify-defaults',
      'navigation-progress',
      'chunk-reload',
      'reported-errors',
    ],

    // https://v2.quasar.dev/quasar-cli-vite/quasar-config-js#css
    css: ['app.scss'],

    // https://github.com/quasarframework/quasar/tree/dev/extras
    extras: [
      // 'ionicons-v4',
      // 'mdi-v5',
      // 'fontawesome-v6',
      // 'eva-icons',
      // 'themify',
      // 'line-awesome',
      // 'roboto-font-latin-ext', // this or either 'roboto-font', NEVER both!

      'roboto-font', // optional, you are not bound to it
      'material-icons', // optional, you are not bound to it
      'material-icons-outlined',
    ],

    // Full list of options: https://v2.quasar.dev/quasar-cli-vite/quasar-config-js#build
    build: {
      target: {
        browser: ['es2022', 'edge89', 'firefox89', 'chrome89', 'safari15'],
        node: 'node16',
      },

      typescript: {
        strict: true,
        vueShim: true,
        // extendTsConfig (tsConfig) {}
      },

      vueRouterMode: 'history', // available values: 'hash', 'history'
      // vueRouterBase,
      // vueDevtools,
      // vueOptionsAPI: false,

      // rebuildCache: true, // rebuilds Vite/linter/etc cache on startup

      // publicPath: '/',
      // analyze: true,
      // index.html is a Handlebars template the backend renders at runtime.
      // Unquoted, `content="{{x}}"` would become `content={{x}}` and the
      // rendered value would end at its first space. Deep-merged with
      // Quasar's other minifier defaults.
      htmlMinifyOptions: {
        removeAttributeQuotes: false,
      },
      // define: {}
      // ignorePublicFolder: true,
      // minify: false,
      // distDir

      // extendViteConf (viteConf) {},
      // viteVuePluginOptions: {},

      vitePlugins: [
        [
          'vite-plugin-checker',
          {
            eslint: {
              lintCommand:
                'eslint -c ./eslint.config.js "./src*/**/*.{ts,js,mjs,cjs,vue}"',
              useFlatConfig: true,
            },
          },
          // Builds skip it: /verify and CI lint separately, and it dominated build time.
          { server: false, client: ctx.dev },
        ],
        [
          '@intlify/unplugin-vue-i18n/vite',
          {
            include: [fileURLToPath(new URL('./src/i18n', import.meta.url))],
            ssr: ctx.modeName === 'ssr',
          },
        ],
        ...shellTemplatePlugin(),
        freshPaint({
          themes: [
            md3eTheme({
              // Emails use the primary derived from it (BRAND_PRIMARY_COLOR);
              // brand.vitest.spec.ts keeps both in step with these options.
              sourceColor: BRAND_SOURCE_COLOR,
              scheme: 'tonalSpot',
              contrastLevel: 0,
              // MD3 maps the warning role to tone 40 in light mode, which turns
              // the default yellow seed (#F2C037) into an olive/brown (#835500).
              // An orange seed lands on a clean burnt-orange (#a04100) instead.
              warningColor: '#FB8C00',
            }),
          ],
        }),
      ],
    },

    // Full list of options: https://v2.quasar.dev/quasar-cli-vite/quasar-config-js#devServer
    devServer: {
      // https: true
      open: true, // opens browser window automatically

      proxy: {
        '/api': {
          target: 'http://localhost:3000',
        },
        '/robots.txt': 'http://localhost:3000',
        '/sitemap.xml': 'http://localhost:3000',
        '/manifest.webmanifest': 'http://localhost:3000',
      },
    },

    // https://v2.quasar.dev/quasar-cli-vite/quasar-config-js#framework
    framework: {
      config: {
        dark: 'auto',
        loadingBar: { color: 'accent' },
      },

      cssAddon: true,
      // iconSet: 'material-icons', // Quasar icon set
      // lang: 'en-US', // Quasar language pack

      // For special cases outside of where the auto-import strategy can have an impact
      // (like functional components as one of the examples),
      // you can manually specify Quasar components/directives to be available everywhere:
      //
      // components: [],
      directives: ['TouchPan', 'TouchSwipe'],

      // Quasar plugins
      plugins: ['Dialog', 'Notify', 'Loading', 'LoadingBar', 'Meta'],
    },

    // animations: 'all', // --- includes all animations
    // https://v2.quasar.dev/options/animations
    animations: [],

    // https://v2.quasar.dev/quasar-cli-vite/quasar-config-js#sourcefiles
    // sourceFiles: {
    //   rootComponent: 'src/App.vue',
    //   router: 'src/router/index',
    //   store: 'src/store/index',
    //   registerServiceWorker: 'src-pwa/register-service-worker',
    //   serviceWorker: 'src-pwa/custom-service-worker',
    //   pwaManifestFile: 'src-pwa/manifest.json',
    //   electronMain: 'src-electron/electron-main',
    //   electronPreload: 'src-electron/electron-preload'
    // },

    // https://v2.quasar.dev/quasar-cli-vite/developing-ssr/configuring-ssr
    ssr: {
      prodPort: 3000, // The default port that the production server should use
      // (gets superseded if process.env.PORT is specified at runtime)

      middlewares: [
        'render', // keep this as last one
      ],

      // extendPackageJson (json) {},
      // extendSSRWebserverConf (esbuildConf) {},

      // manualStoreSerialization: true,
      // manualStoreSsrContextInjection: true,
      // manualStoreHydration: true,
      // manualPostHydrationTrigger: true,

      pwa: false,
      // pwaOfflineHtmlFilename: 'offline.html', // do NOT use index.html as name!

      // pwaExtendGenerateSWOptions (cfg) {},
      // pwaExtendInjectManifestOptions (cfg) {}
    },

    // https://v2.quasar.dev/quasar-cli-vite/developing-pwa/configuring-pwa
    pwa: {
      workboxMode: 'GenerateSW', // 'GenerateSW' or 'InjectManifest'
      // swFilename: 'sw.js',
      // manifestFilename: 'manifest.json',
      // extendManifestJson (json) {},
      // useCredentialsForManifestTag: true,
      // injectPwaMetaTags: false,
      // extendPWACustomSWConf (esbuildConf) {},
      // extendGenerateSWOptions (cfg) {},
      // extendInjectManifestOptions (cfg) {}
    },

    // Full list of options: https://v2.quasar.dev/quasar-cli-vite/developing-cordova-apps/configuring-cordova
    cordova: {
      // noIosLegacyBuildFlag: true, // uncomment only if you know what you are doing
    },

    // Full list of options: https://v2.quasar.dev/quasar-cli-vite/developing-capacitor-apps/configuring-capacitor
    capacitor: {
      hideSplashscreen: true,
    },

    // Full list of options: https://v2.quasar.dev/quasar-cli-vite/developing-electron-apps/configuring-electron
    electron: {
      // extendElectronMainConf (esbuildConf) {},
      // extendElectronPreloadConf (esbuildConf) {},

      // extendPackageJson (json) {},

      // Electron preload scripts (if any) from /src-electron, WITHOUT file extension
      preloadScripts: ['electron-preload'],

      // specify the debugging port to use for the Electron app when running in development mode
      inspectPort: 5858,

      bundler: 'packager', // 'packager' or 'builder'

      packager: {
        // https://github.com/electron-userland/electron-packager/blob/master/docs/api.md#options
        // OS X / Mac App Store
        // appBundleId: '',
        // appCategoryType: '',
        // osxSign: '',
        // protocol: 'myapp://path',
        // Windows only
        // win32metadata: { ... }
      },

      builder: {
        // https://www.electron.build/configuration/configuration

        appId: 'quasar-project',
      },
    },

    // Full list of options: https://v2.quasar.dev/quasar-cli-vite/developing-browser-extensions/configuring-bex
    bex: {
      // extendBexScriptsConf (esbuildConf) {},
      // extendBexManifestJson (json) {},

      /**
       * The list of extra scripts (js/ts) not in your bex manifest that you want to
       * compile and use in your browser extension. Maybe dynamic use them?
       *
       * Each entry in the list should be a relative filename to /src-bex/
       *
       * @example [ 'my-script.ts', 'sub-folder/my-other-script.js' ]
       */
      extraScripts: [],
    },
  };
});

/**
 * index.html's head is a Handlebars template (see the comment in it).
 *
 * In development this renders it the way the backend does in production
 * (`backend/src/core/seo/shell.ts`), so the dev server shows the same tags and
 * the configured name rather than raw template syntax.
 *
 * Builds keep the template for the backend to render per page, but Quasar
 * prefixes the public path to every quoted `href`/`src` that is not absolute —
 * which a template tag never looks like — so `href="{{url}}"` would ship as
 * `href="/{{url}}"`. The build half undoes exactly that: a value starting with
 * a template tag is only ever one of ours.
 */
function shellTemplatePlugin(): Plugin[] {
  return [
    {
      name: 'inscriva:shell-template-dev',
      apply: 'serve',
      transformIndexHtml: {
        // Before Vite injects its client scripts: only our template is rendered.
        order: 'pre',
        handler(html) {
          const appName = backendEnv('APP_NAME') ?? 'Inscriva';
          const surveyJsLicenseKey = backendEnv('SURVEYJS_LICENSE_KEY');
          const config: PublicConfig = surveyJsLicenseKey
            ? { surveyJsLicenseKey }
            : {};
          const context: ShellContext = {
            appName,
            title: appName,
            config: JSON.stringify(config),
          };

          // The backend's settings (`#core/mail/templating`): built-in blocks
          // only, values escaped.
          return Handlebars.compile(html, {
            knownHelpersOnly: true,
            knownHelpers: { if: true, unless: true, each: true, with: true },
          })(context);
        },
      },
    },
    {
      name: 'inscriva:shell-template-build',
      apply: 'build',
      transformIndexHtml: {
        order: 'post',
        handler: (html) =>
          html.replaceAll(/\b(href|src)=(["'])\/\{\{/g, '$1=$2{{'),
      },
    },
  ];
}

/** A backend setting: from the environment, else the backend's own `.env`. */
function backendEnv(name: string): string | undefined {
  if (process.env[name]) {
    return process.env[name];
  }

  try {
    const env = parseEnv(
      readFileSync(new URL('../backend/.env', import.meta.url), 'utf8'),
    );
    return env[name] || undefined;
  } catch {
    // No backend env file.
    return undefined;
  }
}
