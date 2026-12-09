import type { AtomSetParameters, AtomSetResult, WritableAtom } from '@einfach/core'
import type { MaybeRefOrGetter } from 'vue'
import { toRaw, toValue } from 'vue'
import { defaultStore, injectStoreRef } from './Provider'
import type { HookOption } from './type'

/**
 * 获取写入 atom 的 setter 函数（支持响应式 atom/store 与 Provider 动态切换）
 */
export function useSetAtom<
  AtomType extends WritableAtom<unknown, any, unknown>,
>(
  atom: MaybeRefOrGetter<AtomType>,
  options: HookOption = {},
): (...args: AtomSetParameters<AtomType>) => AtomSetResult<AtomType> {
  const injectedStore = injectStoreRef()

  return (...args: AtomSetParameters<AtomType>) => {
    const explicit = toValue(options.store)
    const targetStore = explicit
      ? toRaw(explicit)
      : injectedStore
        ? toRaw(toValue(injectedStore))
        : defaultStore
    return targetStore.setter(toRaw(toValue(atom)), ...args) as AtomSetResult<AtomType>
  }
}
