import TableLoadQueue from './tableLoadQueue'

/** A promise that a test settles by hand, to control when a load or a caller's work finishes */
function deferred<T>() {
  let resolve: (value: T) => void
  const promise = new Promise<T>(res => {
    resolve = res
  })
  return { promise, resolve }
}

/** Lets everything that is ready to run do so */
function tick(): Promise<void> {
  return new Promise(resolve => {
    setImmediate(resolve)
  })
}

describe('TableLoadQueue', () => {
  it('loads a table once for callers that ask for it at the same time and shares it between them', async () => {
    const queue = new TableLoadQueue()
    const table = { rows: [1, 2, 3] }
    const load = jest.fn(async () => table)

    const results = await Promise.all([
      queue.useTable('table', load, loaded => loaded),
      queue.useTable('table', load, async loaded => loaded),
      queue.useTable('table', load, loaded => loaded.rows.length),
    ])

    expect(results[0]).toBe(table)
    expect(results[1]).toBe(table)
    expect(results[2]).toEqual(3)
    expect(load).toHaveBeenCalledTimes(1)
  })

  it('lets a caller join while the table is being used by another', async () => {
    const queue = new TableLoadQueue()
    const load = jest.fn(async () => 'table')
    const firstCallersWork = deferred<string>()

    const first = queue.useTable('table', load, () => firstCallersWork.promise)
    // the table has been loaded and the first caller is working with it
    await tick()
    const second = queue.useTable('table', load, loaded => `second used ${loaded}`)
    firstCallersWork.resolve('first finished')

    await expect(first).resolves.toEqual('first finished')
    await expect(second).resolves.toEqual('second used table')
    expect(load).toHaveBeenCalledTimes(1)
  })

  it('gives the table to one caller at a time', async () => {
    const queue = new TableLoadQueue()
    let working = 0
    let mostWorkingAtOnce = 0
    const use = async () => {
      working += 1
      mostWorkingAtOnce = Math.max(mostWorkingAtOnce, working)
      await tick()
      working -= 1
    }

    await Promise.all([1, 2, 3, 4].map(() => queue.useTable('table', async () => 'table', use)))

    expect(mostWorkingAtOnce).toEqual(1)
  })

  it('loads one table at a time and finishes with it before loading the next', async () => {
    const queue = new TableLoadQueue()
    const events: string[] = []
    const loader = (name: string) => async () => {
      events.push(`load ${name} starts`)
      await tick()
      events.push(`load ${name} ends`)
      return name
    }
    const user = (name: string) => async () => {
      events.push(`${name} starts`)
      await tick()
      events.push(`${name} ends`)
    }

    await Promise.all([
      queue.useTable('a', loader('a'), user('a1')),
      queue.useTable('b', loader('b'), user('b1')),
      queue.useTable('a', loader('a'), user('a2')),
      queue.useTable('b', loader('b'), user('b2')),
    ])

    expect(events).toEqual([
      'load a starts',
      'load a ends',
      'a1 starts',
      'a1 ends',
      'a2 starts',
      'a2 ends',
      'load b starts',
      'load b ends',
      'b1 starts',
      'b1 ends',
      'b2 starts',
      'b2 ends',
    ])
  })

  it('loads a table again when it is asked for after everyone has finished with it', async () => {
    const queue = new TableLoadQueue()
    const load = jest.fn(async () => 'table')

    await queue.useTable('table', load, loaded => loaded)
    await queue.useTable('table', load, loaded => loaded)

    expect(load).toHaveBeenCalledTimes(2)
  })

  it('tells every waiting caller when a table cannot be loaded and carries on with other tables', async () => {
    const queue = new TableLoadQueue()
    const error = new Error('cannot load')
    const failingLoad = jest.fn(async (): Promise<string> => {
      throw error
    })
    const use = jest.fn()

    const results = await Promise.allSettled([
      queue.useTable('a', failingLoad, use),
      queue.useTable(
        'b',
        async () => 'b',
        loaded => loaded,
      ),
      queue.useTable('a', failingLoad, use),
    ])

    expect(results).toEqual([
      { status: 'rejected', reason: error },
      { status: 'fulfilled', value: 'b' },
      { status: 'rejected', reason: error },
    ])
    expect(failingLoad).toHaveBeenCalledTimes(1)
    expect(use).not.toHaveBeenCalled()
  })

  it('tells the caller when a load function throws instead of returning a promise', async () => {
    const queue = new TableLoadQueue()
    const error = new Error('cannot load')
    const failingLoad = (): Promise<string> => {
      throw error
    }

    await expect(queue.useTable('table', failingLoad, loaded => loaded)).rejects.toBe(error)
  })

  it('tries to load a table again after a failed load', async () => {
    const queue = new TableLoadQueue()
    const load = jest.fn<Promise<string>, []>()
    load.mockRejectedValueOnce(new Error('cannot load'))
    load.mockResolvedValueOnce('table')

    await expect(queue.useTable('table', load, loaded => loaded)).rejects.toThrow('cannot load')
    await expect(queue.useTable('table', load, loaded => loaded)).resolves.toEqual('table')
    expect(load).toHaveBeenCalledTimes(2)
  })

  it('tells only the caller whose own work failed and carries on with the others', async () => {
    const queue = new TableLoadQueue()
    const load = jest.fn(async () => 'table')
    const error = new Error('cannot use')

    const results = await Promise.allSettled([
      queue.useTable('table', load, () => 'first'),
      queue.useTable('table', load, (): string => {
        throw error
      }),
      queue.useTable('table', load, async (): Promise<string> => {
        throw error
      }),
      queue.useTable('table', load, () => 'last'),
    ])

    expect(results).toEqual([
      { status: 'fulfilled', value: 'first' },
      { status: 'rejected', reason: error },
      { status: 'rejected', reason: error },
      { status: 'fulfilled', value: 'last' },
    ])
    expect(load).toHaveBeenCalledTimes(1)
  })

  it("starts a fresh load when a table is asked for again straight after the last caller's own work failed", async () => {
    const queue = new TableLoadQueue()
    const load = jest.fn(async () => 'table')
    const failingUse = (): string => {
      throw new Error('cannot use')
    }

    await expect(queue.useTable('table', load, failingUse)).rejects.toThrow('cannot use')
    await expect(queue.useTable('table', load, loaded => loaded)).resolves.toEqual('table')
    expect(load).toHaveBeenCalledTimes(2)
  })

  it('does not tell a load to stop when it finishes in time', async () => {
    const queue = new TableLoadQueue()
    let signalGivenToLoad: AbortSignal
    const load = async (signal: AbortSignal) => {
      signalGivenToLoad = signal
      return 'table'
    }

    await queue.useTable('table', load, loaded => loaded)
    await tick()

    expect(signalGivenToLoad.aborted).toEqual(false)
  })

  describe('when a table takes too long to load', () => {
    const neverLoads = () => new Promise<string>(() => {})

    it('gives up on it so that other tables are not held up', async () => {
      const queue = new TableLoadQueue(20)

      const results = await Promise.allSettled([
        queue.useTable('stuck', neverLoads, loaded => loaded),
        queue.useTable(
          'fine',
          async () => 'fine',
          loaded => loaded,
        ),
      ])

      expect(results[0].status).toEqual('rejected')
      expect((results[0] as PromiseRejectedResult).reason.message).toEqual('Table "stuck" was not loaded within 20ms')
      expect(results[1]).toEqual({ status: 'fulfilled', value: 'fine' })
    })

    it('tells the load to stop', async () => {
      const queue = new TableLoadQueue(20)
      let signalGivenToLoad: AbortSignal
      const load = (signal: AbortSignal) => {
        signalGivenToLoad = signal
        return neverLoads()
      }

      await expect(queue.useTable('stuck', load, loaded => loaded)).rejects.toThrow('was not loaded within 20ms')

      expect(signalGivenToLoad.aborted).toEqual(true)
      expect(signalGivenToLoad.reason.message).toEqual('Table "stuck" was not loaded within 20ms')
    })

    it('tells every waiting caller and starts a fresh load when the table is asked for again', async () => {
      const queue = new TableLoadQueue(20)
      const load = jest.fn<Promise<string>, [AbortSignal]>()
      load.mockImplementationOnce(neverLoads)
      load.mockResolvedValueOnce('table')
      const use = jest.fn((loaded: string) => loaded)

      const results = await Promise.allSettled([
        queue.useTable('table', load, use),
        queue.useTable('table', load, use),
        queue.useTable('table', load, use),
      ])
      expect(results.map(result => result.status)).toEqual(['rejected', 'rejected', 'rejected'])
      expect(use).not.toHaveBeenCalled()

      await expect(queue.useTable('table', load, use)).resolves.toEqual('table')
      expect(load).toHaveBeenCalledTimes(2)
    })

    it.each([
      ['fails', (settle: { reject: (error: Error) => void }) => settle.reject(new Error('stopped'))],
      ['finishes', (settle: { resolve: (table: string) => void }) => settle.resolve('late table')],
    ])('is not affected if the abandoned load %s later', async (_outcome, settleAbandonedLoad) => {
      const unhandledRejection = jest.fn()
      process.on('unhandledRejection', unhandledRejection)
      try {
        const queue = new TableLoadQueue(20)
        let settle: { resolve: (table: string) => void; reject: (error: Error) => void }
        const abandonedLoad = () =>
          new Promise<string>((resolve, reject) => {
            settle = { resolve, reject }
          })

        await expect(queue.useTable('table', abandonedLoad, loaded => loaded)).rejects.toThrow('was not loaded within')
        settleAbandonedLoad(settle)
        await tick()

        await expect(
          queue.useTable(
            'table',
            async () => 'table',
            loaded => loaded,
          ),
        ).resolves.toEqual('table')
        await tick()
        expect(unhandledRejection).not.toHaveBeenCalled()
      } finally {
        process.off('unhandledRejection', unhandledRejection)
      }
    })
  })
})
