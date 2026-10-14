# Verification

## Passed locally

- Node tests: profile membership, Always On, pause/restore across reload, partial failures, sync fallback and recovery, search/filter/sort, profile-name validation, self exclusion, managed extensions, and asset/manifest integrity.
- JavaScript syntax checks on all five modules.
- Standard-library ZIP generation and archive integrity check.
- PNG dimensions match the manifest’s icon sizes.
- All three HTML screens reference existing local assets and use external scripts compatible with the default Manifest V3 content security policy.

These tests use simulated Chrome APIs. They establish core logic and package structure, not live extension behavior.

## Still required in an isolated Chrome profile

Browser launch failed under the execution sandbox. These checks have not passed yet:

- Load the packaged extension and verify the popup’s real dimensions, scrolling, long names, missing icons, light/dark appearance, and no console errors.
- Activate native switches with Space and navigate every action with Tab. Check focus after toggling and profile changes.
- Toggle a disposable extension and confirm Chrome’s actual state changes. Reject a native permission prompt and confirm accurate error feedback.
- Pause, close/reopen the popup, then restore; verify previously disabled items remain disabled.
- Apply profiles, including an empty profile, and verify Always On and apps are handled as described.
- Create, rename, delete, and save profiles; verify membership after reopening. Test storage failure recovery.
- Save all eight preferences and inspect their effects, including grouped apps where supported.
- Verify cross-device Chrome Sync using the same extension identity.

No existing user extensions, settings, or profiles were modified during this work.
