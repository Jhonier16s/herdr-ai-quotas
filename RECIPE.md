# AI Quotas

A compact Herdr sidebar panel for checking how much Codex and Antigravity
usage remains and when each window resets.

![AI Quotas panel, showing fictional usage](preview.png)

## What you see

A 340 px sidebar block sits above the existing Herdr footer. The header has
a quota glyph, the title, the age of the latest reading and a refresh button.
Codex and Antigravity each have a provider icon and their own section. Each
row shows its window, reset countdown and remaining percentage above a
four-pixel bar.

## How it behaves

Green means more than 50% remains, amber means 20–50%, and red means under 20%.
The panel uses the active Herdr theme. Refresh bypasses the five-minute cache;
the button spins while a request is in flight. A provider error stays in its
own section. The list scrolls, and a narrow sidebar rail shows just refresh.

## Built from

Add `mods/ai-quotas` to a block in a personal layout. The mod uses `gpui-base`
progress parts and buttons, `herdr.exec` for local CLI calls, built-in Herdr
provider icons, and disk-backed `localStorage`. Codex uses the stdio App Server
protocol through a dependency-free Node helper; Antigravity uses `agy usage
--json`. The `codexExecutable` block prop can select a native binary on Windows.

## Watch out

Duplicate the active layout before adding the block. Never ship a personal
layout, a credential store, an installed mod's cache, or screenshots of a
real account. If a provider does not supply a reset time, show `Reset unknown`.
An incomplete or unavailable session is a normal provider state.

## Done when

`herdr-app check` loads the mod, both providers update independently, and
refresh bypasses a fresh cache without creating a duplicate in-flight request.
The bars and icons are legible in dark and light themes.
