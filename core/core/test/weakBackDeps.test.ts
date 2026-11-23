import { describe, expect, jest, test } from '@jest/globals'
import { atom, createCacheStomById, createStore, selectAtom } from '../src'

const gcFn = (globalThis as { gc?: () => void }).gc

async function flushGc() {
  if (!gcFn) {
    return
  }
  for (let i = 0; i < 4; i += 1) {
    gcFn()
    await new Promise((resolve) => setTimeout(resolve, 10))
  }
}

describe('weak backDependencies & createCacheStom LRU lifecycle', () => {
  test('fire-and-forget inline subscribed derived atom stays alive until unsubscribed', async () => {
    const store = createStore()
    const source = atom(1)
    const listener = jest.fn()

    let unsub!: () => void
    ;(() => {
      // 内联派生 atom 不保存在任何外部变量中
      unsub = store.sub(
        atom((get) => get(source) * 10),
        listener,
      )
    })()

    await flushGc()

    store.setter(source, 2)
    expect(listener).toHaveBeenCalledTimes(1)

    unsub()
    store.setter(source, 3)
    expect(listener).toHaveBeenCalledTimes(1)
  })

  test('intermediate derived atom evicted from LRU stays alive while downstream leaf is subscribed', async () => {
    const store = createStore()
    const source = atom(1)

    const getMiddleAtom = createCacheStomById({
      debuggerKey: 'middle',
      maxSize: 2,
      createAtom: (id: string) => atom((get) => get(source) + Number(id)),
    })

    const leaf = atom((get) => get(getMiddleAtom('1')) * 2)
    const listener = jest.fn()
    const unsub = store.sub(leaf, listener)
    expect(store.getter(leaf)).toBe(4)

    // 写入 2、3、4 将 '1' 挤出 getMiddleAtom 的 LRU 缓存
    expect(store.getter(getMiddleAtom('2'))).toBe(3)
    expect(store.getter(getMiddleAtom('3'))).toBe(4)
    expect(store.getter(getMiddleAtom('4'))).toBe(5)

    await flushGc()

    // leaf 仍在订阅中，其 dependenciesMap 持有原 middle('1')，传播链路不断裂
    store.setter(source, 10)
    expect(listener).toHaveBeenCalledTimes(1)
    expect(store.getter(leaf)).toBe(22)

    unsub()
  })

  test('unreferenced derived atoms stop re-evaluating and are GC-collected when --expose-gc is enabled', async () => {
    const store = createStore()
    const rowMapAtom = atom(
      new Map<string, number>([
        ['r1', 1],
        ['r2', 2],
        ['r3', 3],
        ['r4', 4],
      ]),
    )

    let evalCount = 0
    const weakRefs: WeakRef<object>[] = []

    const getRowAtom = createCacheStomById({
      debuggerKey: 'rowSelect',
      maxSize: 2,
      createAtom: (rowId: string) => {
        const derived = selectAtom(rowMapAtom, (map) => {
          evalCount += 1
          return map.get(rowId) ?? 0
        })
        weakRefs.push(new WeakRef(derived))
        return derived
      },
    })

    ;(() => {
      // 依次挂载并卸载 r1, r2, r3, r4；LRU(maxSize=2) 仅保留 r3, r4
      for (const id of ['r1', 'r2', 'r3', 'r4']) {
        const unsub = store.sub(getRowAtom(id), () => {})
        unsub()
      }
    })()

    expect(weakRefs.length).toBe(4)

    if (gcFn) {
      await flushGc()

      // r1、r2 已被 LRU 淘汰且已取消订阅，应被 GC 回收
      expect(weakRefs[0].deref()).toBeUndefined()
      expect(weakRefs[1].deref()).toBeUndefined()
      // r3、r4 仍在 LRU 缓存中，保持存活
      expect(weakRefs[2].deref()).toBeDefined()
      expect(weakRefs[3].deref()).toBeDefined()

      evalCount = 0
      store.setter(
        rowMapAtom,
        new Map([
          ['r1', 10],
          ['r2', 20],
          ['r3', 30],
          ['r4', 40],
        ]),
      )
      // 已回收的 r1、r2 不再参与僵尸重算，仅存活的 r3、r4 被重算
      expect(evalCount).toBe(2)
    }
  })
})
