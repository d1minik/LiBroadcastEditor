# LiBroadcastEditor

Adjust board colors, player bars, clocks, and layout on Lichess broadcasts.

## Package for the Chrome Web Store

From the repository root:

```sh
python3 tools/package_release.py
```

This writes `releases/LiBroadcastEditorV<version>.zip`. The version comes from `extension/manifest.json`, and `manifest.json` is at the root of the zip. Upload that file to the Chrome Web Store.

The script packages only git-tracked files under `extension/`, plus `LICENSE`. Add new files before running it. Bump `version` in `extension/manifest.json` before each store upload. The zip is not committed.
