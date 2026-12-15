import { defineStore } from 'pinia'
import type { DishDraft } from '../api/catalog'

export interface SubmissionDraftState {
  draft: DishDraft
  priceYuan: string | number
  tagsText: string
  file?: File
}

function openDrafts() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('szu-foodie', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('drafts')
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

export const useSubmissionDrafts = defineStore('submissionDrafts', () => {
  const drafts = new Map<string, SubmissionDraftState>()
  let database: Promise<IDBDatabase> | undefined

  async function useDrafts<T>(
    mode: IDBTransactionMode,
    operation: (store: IDBObjectStore) => IDBRequest<T>,
  ): Promise<T> {
    const db = await (database ??= openDrafts())
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('drafts', mode)
      const request = operation(transaction.objectStore('drafts'))
      transaction.oncomplete = () => resolve(request.result)
      transaction.onabort = () => reject(transaction.error)
    })
  }

  async function read(key: string): Promise<SubmissionDraftState | undefined> {
    return drafts.get(key) ?? (await useDrafts('readonly', (store) => store.get(key)))
  }
  async function save(key: string, value: SubmissionDraftState) {
    drafts.set(key, value)
    await useDrafts('readwrite', (store) => store.put(value, key))
  }
  async function remove(key: string) {
    drafts.delete(key)
    await useDrafts('readwrite', (store) => store.delete(key))
  }
  function clear() {
    drafts.clear()
  }
  return { read, save, remove, clear }
})
