function label(value) {
  return typeof value === "string" ? value.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, 80) : "";
}

export function parseAntigravity(body) {
  const groups = body?.command?.name === "usage" ? body.command.data?.groups : null;
  if (body?.status !== "SUCCESS" || !Array.isArray(groups)) return [];

  const rows = [];
  for (const group of groups) {
    if (!Array.isArray(group?.buckets)) continue;
    for (const bucket of group.buckets) {
      const fraction = bucket?.remaining_fraction;
      if (!Number.isFinite(fraction) || fraction < 0 || fraction > 1) continue;
      const window = bucket.window === "weekly" ? "Weekly" : label(bucket.window);
      const reset = typeof bucket.reset_time === "string" ? Date.parse(bucket.reset_time) : NaN;
      rows.push({
        group: label(group.name) || "Models",
        label: window || label(bucket.name) || "Quota",
        remaining: fraction * 100,
        resetAt: Number.isFinite(reset) ? reset : null,
      });
      if (rows.length === 32) return rows;
    }
  }
  return rows;
}

export async function readAntigravity(exec) {
  let result;
  try {
    result = await exec("agy", ["usage", "--json"], { timeout: 15_000 });
  } catch {
    return { error: "cliUnavailable" };
  }

  if (result.code !== 0) {
    // Classify known auth errors, but never show or persist raw CLI output.
    return /not (?:logged in|signed in|authenticated)|agy login|unauthenticated/i.test(result.stderr)
      ? { error: "agySession" } : { error: "unavailable" };
  }

  try {
    const rows = parseAntigravity(JSON.parse(result.stdout.replace(/^\uFEFF/, "")));
    return rows.length ? { rows } : { error: "noData" };
  } catch {
    return { error: "noData" };
  }
}
