const debugEnabledKey = 'pool-physics-lab:debug-enabled'
const lastDrillKey = 'pool-physics-lab:curriculum:last'

export function loadDebugEnabled(): boolean {
  try {
    return localStorage.getItem(debugEnabledKey) === '1'
  } catch {
    return false
  }
}

export function saveDebugEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(debugEnabledKey, enabled ? '1' : '0')
  } catch {
    // Keep preference in memory for this session when storage is blocked.
  }
}

export function loadLastDrillId(): string | undefined {
  try {
    const value = localStorage.getItem(lastDrillKey)
    return value && value.trim() ? value.trim() : undefined
  } catch {
    return undefined
  }
}

export function saveLastDrillId(drillId: string): void {
  try {
    localStorage.setItem(lastDrillKey, drillId)
  } catch {
    // Keep selection in memory for this session when storage is blocked.
  }
}
