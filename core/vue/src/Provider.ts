import type { Store } from '@einfach/core'
import { getDefaultStore } from '@einfach/core'
import type { InjectionKey, MaybeRefOrGetter, Plugin, PropType } from 'vue'
import { computed, defineComponent, hasInjectionContext, inject, provide, toRaw, toValue } from 'vue'

export const defaultStore = getDefaultStore()

export const StoreKey: InjectionKey<MaybeRefOrGetter<Store>> = Symbol('einfach-store')

/**
 * Einfach Provider 组件，向子树提供自定义 store（支持响应式 store prop 切换）
 */
export const Provider = defineComponent({
  name: 'EinfachProvider',
  props: {
    store: {
      type: Object as PropType<Store>,
      default: undefined,
    },
  },
  setup(props, { slots }) {
    const storeRef = computed(() => (props.store ? toRaw(props.store) : defaultStore))
    provide(StoreKey, storeRef)
    return () => slots.default?.()
  },
})

/**
 * 创建 Vue 插件，用于在 app.use(...) 中全局注入 store
 */
export function createEinfachPlugin(store: Store = defaultStore): Plugin {
  return {
    install(app) {
      app.provide(StoreKey, toRaw(store))
    },
  }
}

/**
 * 读取当前上下文中注入的原始 Store（兼容 app.runWithContext）
 */
export function injectStoreRef(): MaybeRefOrGetter<Store> | undefined {
  if (!hasInjectionContext()) {
    return undefined
  }
  return inject(StoreKey, undefined)
}

/**
 * 从 Vue 依赖注入上下文中读取当前 store（兼容 app.runWithContext）
 */
export function useStoreContext(): Store | undefined {
  const provided = injectStoreRef()
  return provided ? toRaw(toValue(provided)) : undefined
}
