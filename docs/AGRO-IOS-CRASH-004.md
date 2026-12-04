# AGRO-IOS-CRASH-004 — iOS diagnostic Build 2

## Scope

Local preparation only: version 1.0.0, iOS buildNumber 2. No EAS build or submission was started. Existing Android versionCode 8 and user changes are preserved. No Supabase settings or database changes.

## Startup path

package.json -> index.js -> Metro platform resolution:
- Android/web: src/diagnostics/entry.js -> original expo-router/entry.
- iOS: src/diagnostics/entry.ios.js -> install early handlers -> Expo registration -> DiagnosticRoot -> protected, deferred expo-router/build/qualified-entry import -> existing Router/routes/runtime.

The qualified App and renderRootComponent are the same modules used by installed Expo Router 57 entry-classic. These are internal integration points: recheck this entry when upgrading Expo Router/RN. Diagnostic code imports neither the application runtime nor auth configuration.

The iOS root has a React error boundary and an external report store. ErrorUtils covers the legacy JS exception pipeline; feature-detected RN$registerExceptionListener covers the installed RN C++ exception pipeline. Nonfatal errors and errors before a usable root registration continue to the original handler. Only the first handled fatal is intercepted. A subsequent fatal, including a broken diagnostic renderer, is delegated rather than silently swallowed.

The first report contains a bounded message, phase, diagnostic/build identifier and up to nine stack lines. Known public auth values, credential assignments, bearer/basic credentials, JWT/key-shaped strings, URLs and email addresses are redacted. Arbitrary objects/session/request bodies are not serialized. Reports remain in memory; no network upload, persistent storage or clipboard integration is added. Do not continue application work after a captured fatal.

## Tester procedure

Install the approved diagnostic Build 2 through TestFlight when it becomes available. Open normally. If the diagnostic screen appears, screenshot the identifier, phase, message and first stack lines. Scroll and take another screenshot if needed. Send screenshots with the device/iOS version and whether this was a fresh install or update. Close the app after capturing. The screen attempts to hide the native splash without depending on app initialization.

## Limits and fallback

Cannot intercept syntax/bytecode failures before this entry executes, native crashes, OOM/watchdog termination, unusable JS runtimes/renderers, or all native-direct fatal reports. React Native initialization before this entry's handlers/registration is also outside guaranteed coverage. A blank screen/crash is not proof that no JS exception occurred. This is temporary diagnostic handling, not a recovery mechanism or the root-cause fix.

If no diagnostic screen appears, Miroslav should send TestFlight feedback and the full Apple Analytics crash report for Build 2 with the exact reproduction time. If these still omit the JS message, someone with the phone can record its launch via Windows USB using pymobiledevice3 syslog live (Apple USB driver/service, unlocked phone and Trust required). This needs no Mac/Xcode and no access to the phone by the developer. Without either a renderable error or device logging/previously installed remote telemetry, code running after a native failure cannot retrieve that failure remotely. No telemetry library was added.

For a minified stack, retain matching bundle/source maps from the actual signed Build 2 job if available. The maps from local verification are not automatically valid for a separately generated EAS artifact. Do not use Build 1 maps or assume an export-generated map matches the Xcode archive.

## Local verification

- npm run typecheck: passed.
- npm run lint: passed without lint warnings.
- Targeted Vitest: 7 tests passed (redaction; legacy/native fatal pipelines; first-error retention/delegation; protected startup/fallback; generic platform entry; screenshot UI).
- Production iOS and Android Hermes exports with source maps: passed, in TEMP/agrobim-crash004-ios and TEMP/agrobim-crash004-android. These are local JS exports, not signed/native builds.
- Effective production Expo config: version 1.0.0, iOS com.agrobim.digital / buildNumber 2; Android versionCode 8.
- Native iPhone rendering and the original crash reproduction remain unverified until approved Build 2 is tested.
## Build 2 startup crash — explicit iOS scheme fix (2026-11-23)

Confirmed from EAS build bff41633-6084-438d-929c-fd75ac10c6c3 (FINISHED, production, STORE, 1.0.0 / 2). EAS records git commit 7e383ae4d393b9e3b8b4e89e31709f32e52b2778; this metadata alone does not describe any uncommitted files uploaded with the build. The current local HEAD before this fix is c6baabb and the working tree was clean. No local/tracked ios directory exists; iOS is ignored and EAS logs include prebuild.

The actual Build 2 IPA's Info.plist has CFBundleURLTypes -> CFBundleURLSchemes = [com.agrobim.digital]. Its EXConstants.bundle/app.config has neither top-level scheme nor ios.scheme, while extra.environment is production. Therefore this was not a missing native URL registration.

Installed expo-linking 57.0.12 Schemes.ts collectManifestSchemes reads only Constants.expoConfig.scheme and the current platform's scheme. It does not inspect CFBundleURLTypes. resolveScheme obtains the native app ID but throws the reported production error when manifestSchemes is empty BEFORE adding that app ID as a fallback. Router's getInitialURL uses createURL for an icon launch. This explains why native Prebuild fallback alone did not prevent the JS crash.

Minimal fix: app.config.ts sets ios.scheme = com.agrobim.digital only outside development. Top-level development scheme remains agrobim-dev. Android config, expo-dev-client generation condition, EAS production profile and HTTPS auth callback are unchanged. No packages upgraded. Local iOS buildNumber and diagnostic label now identify 1.0.0 (3); only 1 and 2 appeared in the available EAS list, which is not an App Store Connect reservation check.

Verification: npm run lint and npm run typecheck pass. 21 relevant tests pass, including the new installed-Linking regression: Build 2-style manifest reproduces the exact exception; preview/production configs create the expected iOS URL after the fix. Public/introspect configs were checked for development, preview and production; introspection was also run with EAS_BUILD=true and real local auth values, without disabling requireBuildAuth or printing env values. Production Expo manifest contains ios.scheme; Info.plist introspection includes it (the installed plugin also appends the bundle identifier). No native project files were generated in the working tree.

Next approved build, from C:\xampp\htdocs\agro-bim-mobile:

    npx.cmd eas-cli@latest build --platform ios --profile production

Use ios.buildNumber "3" if still unused in App Store Connect. No build, submit or push was run during this fix. Acceptance on iPhone: cold launch from the icon reaches Home, and returning from sign-in completes successfully. Native signed artifact verification and these device checks remain pending.
