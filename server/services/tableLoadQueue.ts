import { setImmediate } from 'node:timers/promises'

type Job = {
  load: (abortSignal: AbortSignal) => Promise<unknown>
  use: (loaded: unknown) => unknown
  resolve: (result: unknown) => void
  reject: (error: unknown) => void
}

/**
 * Loads large tables one at a time and shares each loaded table between everything that is waiting for it.
 *
 * Source tables can be well over 100MB and need several times their size in memory while being downloaded and parsed.
 * A page often needs the same table for several charts, and loading it separately for each of them at the same time
 * can use more memory than is available.
 *
 * Callers ask to use a table by key. The table is loaded once for all the callers waiting on that key,
 * they are then given it one after another, and it is released before the next table is loaded.
 * So at most one loaded table is held at any time and at most one caller is working with it.
 */
export default class TableLoadQueue {
  /** Jobs waiting for a table, by table key, in the order that tables were first asked for */
  private readonly waiting = new Map<string, Job[]>()

  private working = false

  /**
   * @param loadTimeoutMs how long to wait for a table to load before giving up on it,
   * so that a load which never finishes cannot hold up every later one
   */
  constructor(private readonly loadTimeoutMs = 45 * 1000) {}

  /**
   * Calls `use` with the table loaded by `load` and returns what it returns.
   * `load` is not called if the same table is already being loaded for, or used by, another caller:
   * the same loaded table is shared instead.
   *
   * `load` is given a signal which is aborted if the load takes too long. It should stop loading when that happens,
   * because the next table starts to load straight away.
   *
   * NB: `use` must not hold onto the table after it returns, otherwise it cannot be released
   */
  useTable<Loaded, Result>(
    key: string,
    load: (abortSignal: AbortSignal) => Promise<Loaded>,
    use: (loaded: Loaded) => Promise<Result> | Result,
  ): Promise<Result> {
    return new Promise<Result>((resolve, reject) => {
      const job: Job = { load, use, resolve, reject }
      const jobs = this.waiting.get(key)
      if (jobs) {
        jobs.push(job)
      } else {
        this.waiting.set(key, [job])
      }

      if (!this.working) {
        this.working = true
        this.work()
      }
    })
  }

  /**
   * Works through the waiting tables until none are left.
   * NB: this never rejects because every job is told about its own failure
   */
  private async work(): Promise<void> {
    try {
      while (this.waiting.size > 0) {
        const [key, jobs] = this.waiting.entries().next().value as [string, Job[]]
        // eslint-disable-next-line no-await-in-loop
        await this.loadTableAndRunJobs(key, jobs)
      }
    } finally {
      this.working = false
    }
  }

  private async loadTableAndRunJobs(key: string, jobs: Job[]): Promise<void> {
    let loaded: unknown
    try {
      loaded = await this.loadWithTimeout(key, jobs[0].load)
    } catch (error) {
      // callers that ask for this table from now on start a fresh load
      this.waiting.delete(key)
      jobs.forEach(job => job.reject(error))
      return
    }

    for (;;) {
      const job = jobs.shift()
      let result: unknown
      let error: unknown
      let failed = false
      try {
        // eslint-disable-next-line no-await-in-loop
        result = await job.use(loaded)
      } catch (e) {
        error = e
        failed = true
      }

      // More jobs can join while one is running, so the list is checked again after each of them.
      // NB: when it is empty the table is given up before the caller hears back,
      // so a caller that asks for the same table next always starts a fresh load
      const finished = jobs.length === 0
      if (finished) {
        this.waiting.delete(key)
      }

      if (failed) {
        job.reject(error)
      } else {
        job.resolve(result)
      }

      if (finished) {
        return
      }

      // the result belongs to the caller now: let go of it so that it can be released while this waits
      result = undefined
      error = undefined

      // let the caller finish with its result, and other requests be served, before the next job starts
      // eslint-disable-next-line no-await-in-loop
      await setImmediate()
    }
  }

  /**
   * Loads a table, giving up and telling the load to stop if it takes too long
   */
  private async loadWithTimeout(key: string, load: Job['load']): Promise<unknown> {
    const abortController = new AbortController()
    const { signal } = abortController
    const timedOut = new Promise<never>((_resolve, reject) => {
      signal.addEventListener('abort', () => reject(signal.reason), { once: true })
    })
    const timer = setTimeout(
      () => abortController.abort(new Error(`Table "${key}" was not loaded within ${this.loadTimeoutMs}ms`)),
      this.loadTimeoutMs,
    )
    try {
      // NB: if the load stops with an error of its own after it has timed out, that error is ignored
      return await Promise.race([load(signal), timedOut])
    } finally {
      clearTimeout(timer)
    }
  }
}
