import { defineStore } from 'pinia'
import type { DishDraft } from '../api/catalog'

export interface SubmissionDraftState {
  draft: DishDraft
  priceYuan: string
  tagsText: string
  imageUrl: string
  file?: File
}

export const useSubmissionDrafts = defineStore('submissionDrafts', () => {
  const drafts = new Map<string, SubmissionDraftState>()
  function read(key: string) {
    return drafts.get(key)
  }
  function save(key: string, value: SubmissionDraftState) {
    drafts.set(key, value)
  }
  function remove(key: string) {
    drafts.delete(key)
  }
  function clear() {
    drafts.clear()
  }
  return { read, save, remove, clear }
})
