# Verification

## Passed locally

- Node tests: profile membership, Always On, pause/restore across reload, partial failures, sync fallback and recovery, search/filter/sort, profile-name validation, self exclusion, managed extensions, and asset/manifest integrity.
- JavaScript syntax checks on all five modules.
- Standard-library ZIP generation and archive integrity check.
- PNG dimensions match the manifest’s icon sizes.
- All three HTML screens reference existing local assets and use external scripts compatible with the default Manifest V3 content security policy.

These tests use simulated Chrome APIs. They establish core logic and package structure, not live extension behavior.

## Headless UI verification — 2026-11-01

- All 17 Node tests pass, including search across On/Off and restoration after clearing.
- Actual popup, profiles and options assets rendered in isolated headless Chrome in both themes with illustrative Chrome API fixtures; no runtime exceptions reported.
- Native Space activation of On/Off, `/` search focus, text entry and Backspace clearing verified both directions of search/filter restoration. Accessibility tree exposes the focused, named searchbox.
- The whole search wrapper has an inset 3px focus ring; its top remains inside the main clipping boundary. Focused popup screenshots inspected in both themes.
- Computed blue/background contrast: 6.05:1 light and 9.55:1 dark. Muted text minimum: 5.14:1 light and 5.98:1 dark. These are specific color-pair checks, not a full accessibility certification.
- Regenerated all four toolbar PNG sizes from the updated generator. The old distribution ZIP was intentionally not rebuilt.

## Still required with real extension APIs

The headless UI checks use a loopback fixture server, not a loaded extension. These real-browser checks have not passed yet:

- Load the packaged extension and verify the popup’s real dimensions, scrolling, long names, missing icons, light/dark appearance, and no console errors.
- Activate native switches with Space and navigate every action with Tab. Check focus after toggling and profile changes.
- Toggle a disposable extension and confirm Chrome’s actual state changes. Reject a native permission prompt and confirm accurate error feedback.
- Pause, close/reopen the popup, then restore; verify previously disabled items remain disabled.
- Apply profiles, including an empty profile, and verify Always On and apps are handled as described.
- Create, rename, delete, and save profiles; verify membership after reopening. Test storage failure recovery.
- Save all eight preferences and inspect their effects, including grouped apps where supported.
- Verify cross-device Chrome Sync using the same extension identity.

No existing user extensions, settings, or profiles were modified during this work.
