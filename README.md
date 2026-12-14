# AI Quotas for Herdr

See what’s left before you start your next task. **AI Quotas** is a native
[Herdr App](https://herdr.dev/) sidebar mod for Codex and Antigravity usage,
with remaining percentages and reset countdowns at a glance.

[Download the latest release][release] · [Installation](#install) · [How it works](#how-it-works)

| Dark | Light |
| :---: | :---: |
| ![AI Quotas in Herdr’s dark theme](preview.png) | ![AI Quotas in Herdr’s light theme](preview-light.png) |

*Native Herdr captures with fictional quotas. No account or workspace data is shown.*

## Install

Tested on **Windows** with Herdr App **0.1.21** and Codex CLI **0.177.4**.

1. Download `herdr-ai-quotas.zip` from [Releases][release]. Extract it and copy
   `mods/ai-quotas` into your Herdr App home (`%USERPROFILE%\.config\herdr-app`
   by default). Keep the folder name `ai-quotas`.
2. Back up your Herdr `settings.json`, then duplicate your active layout
   (replace `main` below if you use another layout):

   ```powershell
   herdr-app do layout.clone --name main --as ai-quotas
   ```

3. In `layouts/ai-quotas.json`, add this block to your sidebar column’s
   `children` array, before its footer:

   ```json
   {
     "id": "ai-quotas",
     "type": "block",
     "size": { "px": 340 },
     "content": { "mod": "ai-quotas" }
   }
   ```

   Herdr reloads the clone when you save. To validate the mod:

   ```powershell
   herdr-app check "$env:USERPROFILE\.config\herdr-app\mods\ai-quotas"
   ```

### Provider setup

| Provider | What it needs |
| --- | --- |
| **Codex / OpenAI** | Codex CLI signed into ChatGPT (`codex login`), plus `node` on Herdr’s PATH. No npm dependencies to install for this mod. |
| **Antigravity** | `agy` on Herdr’s PATH and a session created with `agy login`. |

If a Windows npm installation only puts `codex.cmd` or `codex.ps1` on PATH,
point the mod to the native binary. This PowerShell command lists the binary
inside the npm install:

```powershell
$npmBin = Split-Path (Get-Command codex.cmd).Source
Get-ChildItem "$npmBin\node_modules\@openai\codex" -Recurse -Filter codex.exe |
  Select-Object -ExpandProperty FullName
```

Set that path in the layout block’s `content`. Use forward slashes in JSON:

```json
"content": {
  "mod": "ai-quotas",
  "props": { "codexExecutable": "C:/path/to/codex.exe" }
}
```

## How it works

- **Codex** reads the `5h` and `Weekly` windows via the documented
  [`account/rateLimits/read` RPC][codex] over the CLI’s standard streams.
  The mod doesn’t open a listening port, read OAuth files, or start a model turn.
- **Antigravity** runs `agy usage --json` locally and displays the groups and
  windows your account reports.
- **Refresh**: countdowns update every minute. Each provider has a five-minute
  disk-backed cache; click the refresh icon to bypass it. One provider can fail
  without hiding the other’s data. Unknown reset times are shown as unknown.

The mod stores normalized percentages, reset times and status codes in Herdr’s
local storage. It does not collect or store credentials, account IDs, raw
responses or telemetry. To uninstall, switch to your original layout before
removing the cloned layout and mod folder.

## Development

```sh
node --test mods/ai-quotas/tests/quotas.test.mjs
```

See [RECIPE.md](RECIPE.md) for the Herdr catalog brief and [LICENSE](LICENSE)
for the MIT license. Codex and Antigravity icon assets are provided by Herdr;
they are not redistributed in this repository.

[release]: https://github.com/Jhonier16s/herdr-ai-quotas/releases/latest
[codex]: https://developers.openai.com/codex/app-server
