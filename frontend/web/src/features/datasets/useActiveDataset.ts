import { useSyncExternalStore } from 'react'

type Listener = () => void

let activeDatasetId: string | null = null
const listeners = new Set<Listener>()

function emitChange() {
  for (const listener of listeners) {
    listener()
  }
}

export function getActiveDatasetId(): string | null {
  return activeDatasetId
}

export function setActiveDatasetId(datasetId: string | null): void {
  const normalized = datasetId?.trim() || null
  if (normalized === activeDatasetId) return
  activeDatasetId = normalized
  emitChange()
}

export function resetActiveDataset(): void {
  if (activeDatasetId === null) return
  activeDatasetId = null
  emitChange()
}

function subscribe(listener: Listener): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useActiveDatasetId(): string | null {
  return useSyncExternalStore(subscribe, getActiveDatasetId, getActiveDatasetId)
}
