import Dexie, { type Table } from 'dexie'

export interface OfflineAction {
  id?: number
  type: string
  payload: Record<string, unknown>
  createdAt: string
  synced: boolean
}

class OfflineDB extends Dexie {
  actions!: Table<OfflineAction>

  constructor() {
    super('millenia-offline')
    this.version(1).stores({ actions: '++id, synced, createdAt' })
  }
}

export const offlineDb = new OfflineDB()

export async function enqueueOfflineAction(action: Omit<OfflineAction, 'id' | 'synced' | 'createdAt'>) {
  await offlineDb.actions.add({
    ...action,
    createdAt: new Date().toISOString(),
    synced: false,
  })
}

export async function syncOfflineQueue() {
  if (!navigator.onLine) return
  const pending = await offlineDb.actions.where('synced').equals(0).toArray()
  for (const item of pending) {
    try {
      // Field visit / activity logs — extend with real endpoints as needed
      console.info('[offline-sync]', item.type, item.payload)
      await offlineDb.actions.update(item.id!, { synced: true })
    } catch {
      // keep in queue for next sync
    }
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => { void syncOfflineQueue() })
}
