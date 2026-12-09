import type { Store } from '@einfach/core'
import { toRaw, toValue } from 'vue'
import { defaultStore, useStoreContext } from './Provider'
import type { HookOption } from './type'

/**
 * 解析当前作用域使用的 store 实例（支持响应式 options.store 与 Provider 切换）
 */
export function resolveStore(options: HookOption = {}): Store {
  const explicit = toValue(options.store)
  if (explicit) {
    return toRaw(explicit)
  }
  return useStoreContext() || defaultStore
}

/**
 * 获取当前作用域使用的 store 实例
 */
export function useStore(options: HookOption = {}): Store {
  return resolveStore(options)
}
