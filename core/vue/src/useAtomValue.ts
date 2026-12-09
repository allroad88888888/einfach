import type { Atom, AtomState } from '@einfach/core'
import type { MaybeRefOrGetter, ShallowRef } from 'vue'
import { customRef, toRaw, toValue, watch } from 'vue'
import { defaultStore, injectStoreRef } from './Provider'
import type { HookOption } from './type'

/**
 * 只读订阅 atom 值，基于 customRef 实现浅层响应式引用与动态 atom/store 切换
 */
export function useAtomValue<State>(
  atom: MaybeRefOrGetter<Atom<State>>,
  options?: HookOption,
): Readonly<ShallowRef<State>>
export function useAtomValue<AtomType extends Atom<unknown>>(
  atom: MaybeRefOrGetter<AtomType>,
  options?: HookOption,
): Readonly<ShallowRef<AtomState<AtomType>>>
export function useAtomValue<State>(
  atom: MaybeRefOrGetter<Atom<State>>,
  options: HookOption = {},
): Readonly<ShallowRef<State>> {
  const injectedStore = injectStoreRef()

  const getStore = () => {
    const explicit = toValue(options.store)
    if (explicit) {
      return toRaw(explicit)
    }
    return injectedStore ? toRaw(toValue(injectedStore)) : defaultStore
  }

  const getAtom = () => toRaw(toValue(atom))

  let currentValue = getStore().getter(getAtom()) as State
  let triggerRef: (() => void) | undefined

  const state = customRef<State>((track, trigger) => {
    triggerRef = trigger
    return {
      get() {
        track()
        return currentValue
      },
      set() {
        // 只读引用，写入请通过 useSetAtom 或 useAtomModel
      },
    }
  })

  watch(
    () => [getAtom(), getStore()] as const,
    ([nextAtom, nextStore], prev, onCleanup) => {
      const nextValue = nextStore.getter(nextAtom) as State
      if (prev && !Object.is(currentValue, nextValue)) {
        currentValue = nextValue
        triggerRef?.()
      } else {
        currentValue = nextValue
      }

      const unsubscribe = nextStore.sub(nextAtom, () => {
        const updated = nextStore.getter(nextAtom) as State
        if (!Object.is(currentValue, updated)) {
          currentValue = updated
          triggerRef?.()
        }
      })

      onCleanup(() => {
        unsubscribe()
      })
    },
    { immediate: true, flush: 'sync' },
  )

  return state as Readonly<ShallowRef<State>>
}
