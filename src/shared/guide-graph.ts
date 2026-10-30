/** What the dashboard shows about the TigerGraph Guide Graph. Never contains credentials. */
export type GuideGraphStats =
  | { configured: false }
  | { configured: true; error: string }
  | {
      configured: true
      totalRuns: number
      finishedRuns: number
      /** Most guided topics (keywords), busiest first. */
      topTopics: { word: string; runs: number; finished: number }[]
    }
