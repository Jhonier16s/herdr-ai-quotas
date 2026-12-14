const windows = [[300, "5h"], [10_080, "Weekly"]];

export function parseCodexLimits(result) {
  const snapshot = result?.rateLimitsByLimitId?.codex ?? result?.rateLimits;
  if (!snapshot || (snapshot.limitId && snapshot.limitId !== "codex")) return [];
  const entries = [snapshot.primary, snapshot.secondary];
  return windows.flatMap(([minutes, label]) => {
    const window = entries.find(item => item?.windowDurationMins === minutes && Number.isFinite(item.usedPercent));
    if (!window) return [];
    const resetAt = Number.isFinite(window.resetsAt) && window.resetsAt > 0 ? window.resetsAt * 1000 : null;
    return [{ group: "", label, remaining: Math.max(0, Math.min(100, 100 - window.usedPercent)), resetAt }];
  });
}

export async function readCodex({ exec, helper, command, cwd }) {
  try {
    const result = await exec("node", [helper, command], { cwd, timeout: 16_000 });
    if (result.code !== 0) return { error: "codexUnavailable" };
    const data = JSON.parse(result.stdout);
    if (data?.rows?.length) return { rows: data.rows };
    if (["session", "limited", "unavailable", "noData", "codexUnavailable"].includes(data?.error)) {
      return { error: data.error };
    }
    return { error: "noData" };
  } catch {
    return { error: "codexUnavailable" };
  }
}
