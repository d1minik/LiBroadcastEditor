# LiBroadcastEditor

Adjust board colors, player bars, clocks, and layout on Lichess broadcasts.

## Upload a new version to the Chrome Web Store

1. Bump `version` in `extension/manifest.json`. The store rejects a package that is not newer than the published version.
2. From the repository root, package the extension:

```sh
python3 tools/package_release.py
```

This writes `releases/LiBroadcastEditorV<version>.zip`. The script includes only git-tracked files under `extension/`, plus `LICENSE`, so add new files before running it.

3. Open the [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole) and select **LiBroadcastEditor**.
4. Open **Package**, choose **Upload new package**, and select the zip.
5. Choose **Submit for review**. After Google approves the draft, the new version is published to existing installs.
