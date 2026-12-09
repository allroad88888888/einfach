import type { Atom, AtomAsyncState, Setter, StatesWithPromise } from '@einfach/core'
import { atom, isPromiseLike } from '@einfach/core'
import type { MaybeRefOrGetter, ShallowRef } from 'vue'
import type { HookOption } from '../type'
import { useAtomValue } from '../useAtomValue'

export type LoadableStatus = 'loading' | 'hasData' | 'hasError'

export interface LoadableValue<T> {
  status: LoadableStatus
  loading: boolean
  data?: T
  error?: Error
}

/**
 * 将异步 derived atom 包装为可同步订阅的 loadable 状态（支持多 store 并发与共享 Promise）
 */
export function loadable<AtomType extends Atom<Promise<unknown>>>(asyncAtom: AtomType) {
  const refreshAtom = atom(0)
  refreshAtom.debugLabel = 'loadable refresh'

  const promiseCache = new WeakMap<Promise<unknown>, LoadableValue<AtomAsyncState<AtomType>>>()
  // 同步期 options.setter 为各 store 独有的 writeAtomState，可用于按 store 去重
  const attachedSetters = new WeakMap<Promise<unknown>, WeakSet<Setter>>()

  const derivedAtom = atom((getter, options) => {
    getter(refreshAtom)
    const value = getter(asyncAtom)
    if (!isPromiseLike(value)) {
      return {
        status: 'hasData',
        data: value,
        loading: false,
      } as LoadableValue<AtomAsyncState<AtomType>>
    }

    const promise = value as StatesWithPromise<AtomAsyncState<AtomType>>

    if (promise.status === 'fulfilled') {
      return {
        status: 'hasData',
        data: promise.value,
        loading: false,
      } as LoadableValue<AtomAsyncState<AtomType>>
    }

    if (promise.status === 'rejected') {
      return {
        status: 'hasError',
        error: promise.reason,
        loading: false,
      } as LoadableValue<AtomAsyncState<AtomType>>
    }

    const cached = promiseCache.get(promise)
    if (cached) {
      return cached
    }

    let setters = attachedSetters.get(promise)
    if (!setters) {
      setters = new WeakSet<Setter>()
      attachedSetters.set(promise, setters)
    }

    const syncSetterKey = options.setter
    if (!setters.has(syncSetterKey)) {
      setters.add(syncSetterKey)
      promise
        .then((data) => {
          promiseCache.set(promise, {
            status: 'hasData',
            data,
            loading: false,
          })
        })
        .catch((error) => {
          promiseCache.set(promise, {
            status: 'hasError',
            error,
            loading: false,
          })
        })
        .finally(() => {
          // 异步回调内重新读取 options.setter，获取对应 store 的 setAtom
          options.setter(refreshAtom, (prev) => prev + 1)
        })
    }

    return {
      status: 'loading',
      loading: true,
    } as LoadableValue<AtomAsyncState<AtomType>>
  })

  return derivedAtom
}

/**
 * 订阅 loadable atom 的组合式函数
 */
export function useLoadable<T>(
  loadableAtom: MaybeRefOrGetter<Atom<LoadableValue<T>>>,
  options?: HookOption,
): Readonly<ShallowRef<LoadableValue<T>>> {
  return useAtomValue(loadableAtom, options)
}
