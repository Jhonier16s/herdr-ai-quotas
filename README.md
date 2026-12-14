# Herdr AI Quotas — Codex & Antigravity usage sidebar for Windows

**Herdr AI Quotas** is an open-source mod for the
[Herdr desktop app](https://herdr.dev/). See how much of your Codex 5-hour and
weekly quotas remains, when each limit resets, and the usage windows reported
by Antigravity, all in your existing sidebar.

[Download the latest release][release] · [Install](#install) · [Install with an agent](#install-with-an-agent) · [FAQ](#faq)

| Dark | Light |
| :---: | :---: |
| ![AI Quotas in Herdr’s dark theme](preview.png) | ![AI Quotas in Herdr’s light theme](preview-light.png) |

*Native Herdr captures with fictional quotas. No account or workspace data is shown.*

## Install

Tested on **Windows** with Herdr App **0.1.21** and Codex CLI **0.177.4**.

### Install with an agent

Paste this into your coding agent, or follow the manual steps below:

```text
Read Herdr App's local AGENTS.md and review the README and mod files at
https://github.com/Jhonier16s/herdr-ai-quotas before installing. Install the
latest release into my Herdr App home, then add the panel to a copy of my
active layout. Preserve my original layout and any existing mod files.
Check which provider CLIs are installed, don't read or export credentials,
and run herdr-app check. Tell me which providers still need setup.
```

### Manual installation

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

## FAQ

### How do I see my Codex 5-hour and weekly limits in Herdr?

Install the mod and sign into ChatGPT with `codex login`. The **OpenAI**
section shows the remaining percentage and reset countdown for each
supported window that Codex reports.

### Do I need an API key?

No. Codex uses your existing ChatGPT sign-in through the Codex CLI.
Antigravity uses your existing `agy login` session. The mod does not ask
you to paste or export a token.

### Can I use just Codex or just Antigravity?

Yes. Set up whichever CLI you use. The other section stays visible and shows
its own unavailable or sign-in message; it does not block the working provider.

### Is this for Herdr App or Herdr TUI?

This is a mod for **Herdr App**, the desktop application. It is not a
Herdr TUI plugin. Windows is the tested platform.

## Development

```sh
node --test mods/ai-quotas/tests/quotas.test.mjs
```

See [RECIPE.md](RECIPE.md) for the Herdr catalog brief and [LICENSE](LICENSE)
for the MIT license. Codex and Antigravity icon assets are provided by Herdr;
they are not redistributed in this repository.

[release]: https://github.com/Jhonier16s/herdr-ai-quotas/releases/latest
[codex]: https://developers.openai.com/codex/app-server
