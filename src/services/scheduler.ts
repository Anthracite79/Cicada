/**
 * Lightweight in-app scheduler.
 *
 * Every 30 seconds, checks the posts store for bundles with
 * status="scheduled" whose scheduledAt time has passed, and publishes them.
 *
 * This runs in the renderer — it only fires while Cicada is open. If the
 * user schedules a post for next Tuesday but Cicada isn't running then,
 * the post waits until the app opens again.
 */

import { usePostsStore } from "@/stores/posts";
import { publishBundle } from "./publish";

let timer: ReturnType<typeof setInterval> | null = null;
let publishingIds = new Set<string>();

async function tick() {
  const now = Date.now();
  const { bundles, updateBundle } = usePostsStore.getState();

  const due = bundles.filter((b) => {
    if (b.status !== "scheduled") return false;
    if (!b.scheduledAt) return false;
    if (publishingIds.has(b.id)) return false;
    const when = Date.parse(b.scheduledAt);
    return !Number.isNaN(when) && when <= now;
  });

  for (const bundle of due) {
    publishingIds.add(bundle.id);
    try {
      const results = await publishBundle(bundle);
      const allOk = results.every((r) => r.ok);
      const anyOk = results.some((r) => r.ok);
      updateBundle(bundle.id, {
        status: allOk ? "posted" : anyOk ? "posted" : "failed",
      });
      // Log outcomes to console so the user can check via devtools if needed
      for (const r of results) {
        if (r.ok) {
          console.log(`[scheduler] published to ${r.platform}: ${r.postId}`);
        } else {
          console.warn(`[scheduler] ${r.platform} failed: ${r.error}`);
        }
      }
    } catch (err) {
      console.error("[scheduler] unexpected error", err);
      updateBundle(bundle.id, { status: "failed" });
    } finally {
      publishingIds.delete(bundle.id);
    }
  }
}

export function startScheduler() {
  if (timer) return;
  timer = setInterval(tick, 30_000);
  // Also tick immediately on startup so an overdue bundle doesn't wait 30s
  tick();
}

export function stopScheduler() {
  if (timer) clearInterval(timer);
  timer = null;
}

/**
 * Manually publish a bundle right now (no waiting for the timer).
 * Used by the "Post now" button in the Composer.
 */
export async function publishNow(bundleId: string) {
  const { bundles, updateBundle } = usePostsStore.getState();
  const bundle = bundles.find((b) => b.id === bundleId);
  if (!bundle) return { ok: false, error: "Bundle not found" };
  if (publishingIds.has(bundleId)) return { ok: false, error: "Already publishing" };

  publishingIds.add(bundleId);
  try {
    const results = await publishBundle(bundle);
    const allOk = results.every((r) => r.ok);
    const anyOk = results.some((r) => r.ok);
    updateBundle(bundleId, { status: allOk ? "posted" : anyOk ? "posted" : "failed" });
    return { ok: allOk, results };
  } finally {
    publishingIds.delete(bundleId);
  }
}
