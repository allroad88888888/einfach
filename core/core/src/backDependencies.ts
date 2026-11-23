import type { Atom } from './type'

type AnyAtom = Atom<unknown>
type WeakConsumerSet = Set<WeakRef<AnyAtom>>

interface ConsumerRecord {
  ref: WeakRef<AnyAtom>
  backSets: Set<WeakConsumerSet>
}

const consumerRegistry =
  typeof FinalizationRegistry === 'function'
    ? new FinalizationRegistry<ConsumerRecord>((record) => {
        record.backSets.forEach((backSet) => {
          backSet.delete(record.ref)
        })
        record.backSets.clear()
      })
    : undefined

export interface BackDependenciesTable {
  addEdge: (dep: AnyAtom, consumer: AnyAtom) => void
  removeEdge: (dep: AnyAtom, consumer: AnyAtom) => void
  pushConsumersReversed: (stack: AnyAtom[], dep: AnyAtom) => void
  clear: () => void
}

/**
 * 反向依赖弱引用表(dep → Set<WeakRef<consumer>>)。
 *
 * 设计要点:
 * 1. 上游 atom 不强引用下游派生 atom——当临时派生 atom(如虚拟滚动卸载行的
 *    selectAtom / 被 LRUCache 淘汰的缓存派生 atom)无外部引用且无活跃订阅时,
 *    可被 V8 GC 正常回收,不会永久驻留在反向依赖集合中造成僵尸重算。
 * 2. 每个 consumer 生命周期内至多向 FinalizationRegistry 注册一次,重算时仅做
 *    O(1) Set 增删,热路径零注册/注销开销。
 * 3. pushConsumersReversed 遍历时顺带惰性清理已失效但尚未触发终结器的空壳引用。
 */
export function createBackDependenciesTable(): BackDependenciesTable {
  let depToConsumers = new WeakMap<AnyAtom, WeakConsumerSet>()
  let consumerRecords = new WeakMap<AnyAtom, ConsumerRecord>()

  function getConsumerRecord(consumer: AnyAtom): ConsumerRecord {
    let record = consumerRecords.get(consumer)
    if (!record) {
      record = {
        ref: new WeakRef(consumer),
        backSets: new Set(),
      }
      consumerRecords.set(consumer, record)
      if (consumerRegistry) {
        consumerRegistry.register(consumer, record)
      }
    }
    return record
  }

  function addEdge(dep: AnyAtom, consumer: AnyAtom) {
    let backSet = depToConsumers.get(dep)
    if (!backSet) {
      backSet = new Set()
      depToConsumers.set(dep, backSet)
    }
    const record = getConsumerRecord(consumer)
    backSet.add(record.ref)
    record.backSets.add(backSet)
  }

  function removeEdge(dep: AnyAtom, consumer: AnyAtom) {
    const backSet = depToConsumers.get(dep)
    const record = consumerRecords.get(consumer)
    if (backSet && record) {
      backSet.delete(record.ref)
      record.backSets.delete(backSet)
    }
  }

  function pushConsumersReversed(stack: AnyAtom[], dep: AnyAtom) {
    const backSet = depToConsumers.get(dep)
    if (!backSet || backSet.size === 0) {
      return
    }
    const refs = Array.from(backSet)
    for (let i = refs.length - 1; i >= 0; i -= 1) {
      const ref = refs[i]
      const consumer = ref.deref()
      if (consumer) {
        stack.push(consumer)
      } else {
        backSet.delete(ref)
      }
    }
  }

  function clear() {
    depToConsumers = new WeakMap()
    consumerRecords = new WeakMap()
  }

  return {
    addEdge,
    removeEdge,
    pushConsumersReversed,
    clear,
  }
}

export interface ListenersTable {
  publish: (atomEntity: AnyAtom) => void
  add: (atomEntity: AnyAtom, listener: () => void) => () => void
  clear: () => void
}

/**
 * 订阅监听表:在 listeners.size > 0 期间强持有被订阅 atom,确保无外部变量持有的
 * 内联订阅派生 atom 不会被弱反向依赖提前回收;全部取消订阅后立即释放强引用。
 */
export function createListenersTable(): ListenersTable {
  let listenersMap = new WeakMap<AnyAtom, Set<() => void>>()
  const activeSubscribedAtoms = new Set<AnyAtom>()

  function publish(atomEntity: AnyAtom) {
    const listenerSet = listenersMap.get(atomEntity)
    if (listenerSet) {
      listenerSet.forEach((listener) => {
        listener()
      })
    }
  }

  function add(atomEntity: AnyAtom, listener: () => void) {
    let listenerSet = listenersMap.get(atomEntity)
    if (!listenerSet) {
      listenerSet = new Set()
      listenersMap.set(atomEntity, listenerSet)
    }
    listenerSet.add(listener)
    activeSubscribedAtoms.add(atomEntity)
    return () => {
      const currentSet = listenersMap.get(atomEntity)
      if (currentSet) {
        currentSet.delete(listener)
        if (currentSet.size === 0) {
          activeSubscribedAtoms.delete(atomEntity)
        }
      }
    }
  }

  function clear() {
    listenersMap = new WeakMap()
    activeSubscribedAtoms.clear()
  }

  return {
    publish,
    add,
    clear,
  }
}
