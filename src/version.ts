const PLAIN = /^v?(\d+)\.(\d+)\.(\d+)$/

/**
 * Should a tab running `running` move to `published`?
 *
 * Versions like 1.4.2 only ever move forward, so an old copy of the version file can't pull a tab back. Any other kind
 * of version (a commit, a date, 1.4.2-beta.1) counts as new when it differs.
 */
export function isNewer(published: string, running: string): boolean {
  const a = PLAIN.exec(published)
  const b = PLAIN.exec(running)
  if (!a || !b) return published !== running
  for (let i = 1; i <= 3; i++) {
    const difference = Number(a[i]) - Number(b[i])
    if (difference !== 0) return difference > 0
  }
  return false
}

/** The version in a version file, or null for anything else: a sign-in page, half a file, a hotel's Wi-Fi page. */
export function versionIn(file: string): string | null {
  let version: unknown
  try {
    version = (JSON.parse(file) as { version?: unknown } | null)?.version
  } catch {
    return null
  }
  if (typeof version !== 'string' && typeof version !== 'number') return null
  const text = String(version).trim()
  return text && text.length <= 200 ? text : null
}
