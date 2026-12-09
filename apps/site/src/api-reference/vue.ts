import type { ApiPackage } from './types'

export const vueApiPackage: ApiPackage = {
  id: 'vue',
  label: 'Vue',
  packageName: '@einfach/vue',
  summary: 'Vue 3 的 atom 绑定、v-model 适配与异步 UI 适配；同时完整再导出 @einfach/core。',
  reexportsCore: true,
  sections: [
    {
      title: 'Vue Store 边界',
      navLabel: 'Store 边界',
      description:
        'Provider 与 createEinfachPlugin 通过 Vue provide/inject 传递 store；子组件按需直取 atom。',
      entries: [
        {
          name: 'Provider',
          role: 'Store Provider',
          description: '为 Vue 子树提供 store，未传时使用 defaultStore。',
          code: 'const store = createStore()\n<Provider :store="store"><App /></Provider>',
        },
        {
          name: 'createEinfachPlugin',
          role: 'Vue 插件',
          description: '在 app.use(...) 中全局注入 store（推荐用于应用入口与 SSR 请求隔离）。',
          code: 'const store = createStore()\ncreateApp(App).use(createEinfachPlugin(store)).mount("#app")',
        },
        {
          name: 'defaultStore',
          role: '默认 Store',
          description: 'Vue 绑定使用的默认 Store 实例。',
          code: 'const value = defaultStore.getter(titleAtom)',
        },
        {
          name: 'StoreKey',
          role: 'InjectionKey',
          description: 'Vue provide/inject 使用的 Store InjectionKey。',
          code: 'const store = inject(StoreKey)',
        },
        {
          name: 'useStoreContext',
          role: '读取 Context',
          description: '读取当前 Vue 组件树注入的 Store。',
          code: 'const store = useStoreContext()',
        },
        {
          name: 'HookOption',
          role: 'Hook 选项',
          description: '为 Vue composables 指定可选 store。',
          code: 'const options: HookOption = { store }',
          kind: 'type',
        },
        {
          name: 'useStore',
          role: '读取 Store',
          description: '取得显式 store、注入的 store 或 defaultStore。',
          code: 'const store = useStore()',
        },
      ],
    },
    {
      title: '读取与写入 atom',
      navLabel: '读写 atom',
      description: 'Vue 读取 API 返回 ShallowRef 以保持不可变快照语义，写入直接调用 store.setter。',
      entries: [
        {
          name: 'useAtomValue',
          role: '订阅读取',
          description: '订阅 atom 并返回 Readonly<ShallowRef<State>>，在 effectScope 销毁时自动取消订阅。',
          code: 'const title = useAtomValue(titleAtom)\nconsole.log(title.value)',
        },
        {
          name: 'useSetAtom',
          role: '仅写入',
          description: '取得 WritableAtom 的 setter。',
          code: "const save = useSetAtom(saveAtom)\nsave({ name: 'Ada' })",
        },
        {
          name: 'useAtom',
          role: '读写元组',
          description: '返回 [valueRef, setValue] 只读元组。',
          code: 'const [count, setCount] = useAtom(countAtom)\nsetCount((prev) => prev + 1)',
        },
        {
          name: 'useAtomModel',
          role: 'v-model 适配',
          description: '将单参数可写 atom 包装为 WritableComputedRef，可直接用于 v-model。',
          code: 'const name = useAtomModel(nameAtom)\n// <input v-model="name" />',
        },
      ],
    },
    {
      title: '异步 UI 适配',
      navLabel: '异步 UI',
      description:
        '异步衍生仍用 Core atom 表达；loadable 和 useLoadable 将 Promise 映射为可响应式订阅的视图状态。',
      entries: [
        {
          name: 'loadable',
          role: '异步 UI 适配',
          description: '把 Promise atom 映射为带 status、loading、data、error 的视图 atom。',
          code: 'const userViewAtom = loadable(userAtom)\nconst view = useAtomValue(userViewAtom)',
        },
        {
          name: 'useLoadable',
          role: '读取 UI 适配',
          description: '订阅 loadable atom 并返回 Readonly<ShallowRef<LoadableValue<T>>>。',
          code: 'const view = useLoadable(userViewAtom)\n// view.value.loading / view.value.data',
        },
        {
          name: 'LoadableStatus',
          role: '视图状态类型',
          description: 'loading、hasData、hasError 的状态联合。',
          code: "const status: LoadableStatus = 'loading'",
          kind: 'type',
        },
        {
          name: 'LoadableValue',
          role: '视图状态结构',
          description: 'loadable 产出的状态对象结构。',
          code: 'const state: LoadableValue<User> = { status: "hasData", loading: false, data }',
          kind: 'type',
        },
      ],
    },
  ],
}
