export const TTL_MS = 300_000;
const errors = new Set(["session", "limited", "unavailable", "noData", "cliUnavailable", "agySession", "codexUnavailable"]);
const pending = new Map();

function snapshot(result, checkedAt) {
  if (errors.has(result?.error)) return { checkedAt, error: result.error };
  const rows = (Array.isArray(result?.rows) ? result.rows : []).slice(0, 32)
    .filter(row => typeof row?.label === "string" && Number.isFinite(row.remaining))
    .map(({ group, label, remaining, resetAt }) => ({
      group: typeof group === "string" ? group.slice(0, 80) : "",
      label: label.slice(0, 80),
      remaining: Math.max(0, Math.min(100, remaining)),
      resetAt: Number.isFinite(resetAt) && resetAt >= 0 ? resetAt : null,
    }));
  return rows.length ? { checkedAt, rows } : { checkedAt, error: "noData" };
}

export function refreshCached(storage, provider, load, { force = false, scope = "" } = {}) {
  const key = `herdr-ai-quotas:v1:${provider}:${scope}`;
  if (pending.has(key)) return pending.get(key);

  if (!force) {
    try {
      const entry = JSON.parse(storage.getItem(key));
      const age = Date.now() - entry?.checkedAt;
      if (Number.isFinite(age) && age >= 0 && age < TTL_MS) {
        return Promise.resolve(snapshot(entry, entry.checkedAt));
      }
    } catch {
      // A corrupt or unavailable cache is a miss, not a provider failure.
    }
  }

  const work = Promise.resolve().then(load)
    .catch(() => ({ error: "unavailable" }))
    .then(result => {
      const entry = snapshot(result, Date.now());
      try {
        storage.setItem(key, JSON.stringify(entry));
      } catch {
        // The live quota is still usable if persistence fails.
      }
      return entry;
    })
    .finally(() => pending.delete(key));
  pending.set(key, work);
  return work;
}
