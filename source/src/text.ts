export const wordCount = (t: string) => t.trim().split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length

/** Counts lines and finished sentences. */
export const sentenceCount = (t: string) => t.split(/\n+|(?<=[.!?…])\s+/).filter((x) => /\p{L}/u.test(x)).length

export const CORRECTION =
  'Correct this as a strict Goethe B2 examiner. Show each mistake, the corrected version and why. Then give me my 3 most important weaknesses.'
