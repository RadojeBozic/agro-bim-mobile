import { expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { runInNewContext } from "node:vm";
import ts from "typescript";
const require = createRequire(import.meta.url);
const eas = require("../eas.json");
function config(stage, type = "public") {
  const result = spawnSync(
    process.execPath,
    ["node_modules/expo/bin/cli", "config", "--type", type, "--json"],
    {
      encoding: "utf8",
      env: { ...process.env, ...eas.build[stage].env },
    },
  );
  if (result.status !== 0)
    throw new Error(`Expo ${stage}/${type} configuration failed`);
  return JSON.parse(result.stdout);
}
function linking(expoConfig, platform = "ios") {
  const constants = {
    expoConfig,
    executionEnvironment: "standalone",
    linkingUri: "",
  };
  const modules = {
    "expo-constants": {
      __esModule: true,
      default: constants,
      ExecutionEnvironment: {
        Bare: "bare",
        Standalone: "standalone",
        StoreClient: "storeClient",
      },
    },
    "expo-modules-core": { Platform: { select: (values) => values[platform] } },
    "./validateURL": { validateURL() {} },
  };
  function load(file) {
    const source = readFileSync(
      `node_modules/expo-linking/src/${file}.ts`,
      "utf8",
    );
    const exports = {};
    const js = ts.transpileModule(source, {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        esModuleInterop: true,
      },
    }).outputText;
    runInNewContext(js, {
      exports,
      require: (name) => {
        if (!(name in modules))
          throw new Error(`Unexpected Linking import ${name}`);
        return modules[name];
      },
      __DEV__: false,
      URLSearchParams,
      console,
    });
    return exports;
  }
  modules["./Schemes"] = load("Schemes");
  return { ...modules["./Schemes"], ...load("createURL") };
}
it("reproduces Build 2's production error even with a native bundle identifier", () => {
  const cfg = config("production");
  delete cfg.scheme;
  delete cfg.ios.scheme;
  expect(cfg.ios.bundleIdentifier).toBe("com.agrobim.digital");
  expect(() => linking(cfg).resolveScheme({})).toThrow(
    "Cannot make a deep link into a standalone app with no custom scheme defined",
  );
});
it.each(["preview", "production"])(
  "%s config resolves an iOS startup URL and writes the native scheme",
  (stage) => {
    const cfg = config(stage);
    expect(cfg.scheme).toBeUndefined();
    expect(cfg.ios.scheme).toBe("com.agrobim.digital");
    expect(linking(cfg).createURL("/home")).toBe("com.agrobim.digital:///home");
    const introspected = config(stage, "introspect");
    const schemes =
      introspected._internal.modResults.ios.infoPlist.CFBundleURLTypes.flatMap(
        (item) => item.CFBundleURLSchemes,
      );
    expect(schemes).toContain("com.agrobim.digital");
    expect(cfg.android.scheme).toBeUndefined();
    expect(cfg.android.versionCode).toBe(8);
  },
  20000,
);
it("keeps the development scheme, HTTPS callback and existing Android configuration", () => {
  const dev = config("development");
  expect(dev.scheme).toBe("agrobim-dev");
  expect(dev.ios.scheme).toBeUndefined();
  expect(linking(dev).resolveScheme({})).toBe("agrobim-dev");
  const prod = config("production");
  expect(prod.android).toEqual(dev.android);
  expect(eas.build.production.env.EXPO_PUBLIC_AUTH_CALLBACK_URL).toBe(
    "https://agrobim.digital/mobile/auth/callback",
  );
});
