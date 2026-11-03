# Switchboard

A compact Chrome extension manager with a redesigned popup, profile editor, and settings page. System light and dark themes, searchable lists, native keyboard controls, and no runtime dependencies.

## Features

- Enable or disable extensions and search by name. Starting a search selects All; choose On or Off to filter the results. Clearing search restores the filter selected before searching.
- Pin Favorites above the main list.
- Create, rename, edit, and delete profiles; new profiles capture currently enabled extensions.
- Include Always On extensions when applying profiles, with optional protection during pause.
- Pause enabled extensions and restore that selection later. Failed restores remain retryable.
- Launch Chrome Apps where Chrome still supports them, and open extension settings.
- Keep all eight original layout and behavior preferences.
- Save preferences and profiles through Chrome sync storage; fall back to local profiles when a sync write fails.

## Development

The repository root is the unpacked extension. No installation or build step is required to prepare the source.

```sh
npm test
npm run package
```

Tests use Node’s built-in test runner. Packaging uses Python’s standard library and writes `dist/switchboard-1.0.0.zip`. The archive contains extension assets and the required license only. `python3 scripts/icons.py` regenerates the PNG icons from the two-switch design.

## Privacy and permissions

Only `management` and `storage` are requested. The code uses Chrome’s management API to list and toggle installed extensions, and storage for preferences and profiles. There are no analytics, remote scripts, content scripts, or host permissions. Pause state stays on the current device. Chrome Sync depends on the browser’s own sync settings.

See the [privacy policy](PRIVACY.md) for local data handling and browser-managed synchronization.

Switchboard is a separate extension with separate storage. It does not automatically read another extension’s saved profiles or preferences. No original installation or saved settings are modified by this project.

## Verification

The core tests cover filtering, profile validation, protected extensions, partial toggle failures, pause/restore recovery, and sync fallback. See `VERIFICATION.md` for the checks actually run and remaining browser checks. Automated tests using fake Chrome APIs do not prove live browser behavior.

## Origin

Switchboard is derived from [Extensity](https://github.com/sergiokas/Extensity), adapting its feature model and storage conventions. Switchboard uses new native JavaScript modules and a new interface. The upstream copyright, redistribution terms, and disclaimer are preserved in `LICENSE.md` and included in every package.
