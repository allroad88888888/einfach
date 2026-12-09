import { describe, expect, test } from '@jest/globals'
import { mount } from '@vue/test-utils'
import { createApp, defineComponent, h, nextTick, ref } from 'vue'
import {
  Provider,
  atom,
  createEinfachPlugin,
  createStore,
  loadable,
  useAtomValue,
  useLoadable,
  useSetAtom,
  useStore,
} from '../src'

describe('@einfach/vue review regressions', () => {
  test('app.runWithContext resolves plugin-provided store', () => {
    const store = createStore()
    const app = createApp({ render: () => null })
    app.use(createEinfachPlugin(store))

    const resolved = app.runWithContext(() => useStore())
    expect(resolved).toBe(store)
  })

  test('preserves inner Vue ref when atom holds a ref value', () => {
    const inner = ref('hello')
    const refAtom = atom(inner)
    const store = createStore()

    let observed: unknown
    mount(
      defineComponent({
        setup() {
          const val = useAtomValue(refAtom, { store })
          observed = val.value
          return () => h('div')
        },
      }),
    )

    expect(observed).toBe(inner)
  })

  test('switches subscription when reactive atom getter changes', async () => {
    const atomA = atom('A')
    const atomB = atom('B')
    const store = createStore()
    const useA = ref(true)

    const Comp = defineComponent({
      setup() {
        const val = useAtomValue(() => (useA.value ? atomA : atomB), { store })
        const setCurrent = useSetAtom(() => (useA.value ? atomA : atomB), { store })
        return () =>
          h('div', [
            h('span', { 'data-testid': 'val' }, val.value),
            h('button', { 'data-testid': 'write', onClick: () => setCurrent('updated') }, 'write'),
          ])
      },
    })

    const wrapper = mount(Comp)
    expect(wrapper.get('[data-testid="val"]').text()).toBe('A')

    useA.value = false
    await nextTick()
    expect(wrapper.get('[data-testid="val"]').text()).toBe('B')

    // Updating old atomA must not affect UI
    store.setter(atomA, 'A2')
    await nextTick()
    expect(wrapper.get('[data-testid="val"]').text()).toBe('B')

    // Writing via useSetAtom targets current atomB
    await wrapper.get('[data-testid="write"]').trigger('click')
    expect(store.getter(atomB)).toBe('updated')
    expect(store.getter(atomA)).toBe('A2')
    expect(wrapper.get('[data-testid="val"]').text()).toBe('updated')
  })

  test('isolates concurrent loadable requests across independent stores', async () => {
    const labelAtom = atom('init')
    const resolvers: Record<string, (v: string) => void> = {}
    const asyncAtom = atom((getter) => {
      const label = getter(labelAtom)
      return new Promise<string>((resolve) => {
        resolvers[label] = resolve
      })
    })
    const sharedLoadable = loadable(asyncAtom)

    const storeA = createStore()
    const storeB = createStore()
    storeA.setter(labelAtom, 'reqA')
    storeB.setter(labelAtom, 'reqB')

    const Reader = defineComponent({
      props: {
        store: { type: Object, required: true },
        id: { type: String, required: true },
      },
      setup(props) {
        const view = useLoadable(sharedLoadable, { store: props.store as any })
        return () => h('span', { 'data-testid': props.id }, view.value.data ?? view.value.status)
      },
    })

    const wrapperA = mount(Reader, { props: { store: storeA, id: 'a' } })
    const wrapperB = mount(Reader, { props: { store: storeB, id: 'b' } })

    expect(wrapperA.get('[data-testid="a"]').text()).toBe('loading')
    expect(wrapperB.get('[data-testid="b"]').text()).toBe('loading')

    resolvers.reqB('data-B')
    resolvers.reqA('data-A')
    await new Promise((resolve) => setTimeout(resolve, 10))
    await nextTick()

    expect(wrapperA.get('[data-testid="a"]').text()).toBe('data-A')
    expect(wrapperB.get('[data-testid="b"]').text()).toBe('data-B')
  })

  test('switches Provider store prop dynamically for both reads and writes', async () => {
    const storeA = createStore()
    const storeB = createStore()
    const countAtom = atom(0)
    storeA.setter(countAtom, 10)
    storeB.setter(countAtom, 20)
    const activeStore = ref(storeA)

    const Child = defineComponent({
      setup() {
        const count = useAtomValue(countAtom)
        const setCount = useSetAtom(countAtom)
        return () =>
          h('div', [
            h('span', { 'data-testid': 'count' }, String(count.value)),
            h('button', { 'data-testid': 'inc', onClick: () => setCount((c) => c + 1) }, 'inc'),
          ])
      },
    })

    const wrapper = mount(
      defineComponent({
        setup() {
          return () =>
            h(Provider, { store: activeStore.value }, { default: () => h(Child) })
        },
      }),
    )

    expect(wrapper.get('[data-testid="count"]').text()).toBe('10')

    activeStore.value = storeB
    await nextTick()
    expect(wrapper.get('[data-testid="count"]').text()).toBe('20')

    await wrapper.get('[data-testid="inc"]').trigger('click')
    expect(storeB.getter(countAtom)).toBe(21)
    expect(storeA.getter(countAtom)).toBe(10)
    expect(wrapper.get('[data-testid="count"]').text()).toBe('21')
  })

  test('notifies both stores when sharing the exact same pending Promise in loadable', async () => {
    let resolveShared!: (val: string) => void
    const sharedPromise = new Promise<string>((resolve) => {
      resolveShared = resolve
    })
    const asyncAtom = atom(() => sharedPromise)
    const sharedLoadable = loadable(asyncAtom)
    const storeA = createStore()
    const storeB = createStore()

    const Reader = defineComponent({
      props: {
        store: { type: Object, required: true },
        id: { type: String, required: true },
      },
      setup(props) {
        const view = useLoadable(sharedLoadable, { store: props.store as any })
        return () => h('span', { 'data-testid': props.id }, view.value.data ?? view.value.status)
      },
    })

    const wrapperA = mount(Reader, { props: { store: storeA, id: 'a' } })
    const wrapperB = mount(Reader, { props: { store: storeB, id: 'b' } })

    expect(wrapperA.get('[data-testid="a"]').text()).toBe('loading')
    expect(wrapperB.get('[data-testid="b"]').text()).toBe('loading')

    resolveShared('done')
    await new Promise((resolve) => setTimeout(resolve, 10))
    await nextTick()

    expect(wrapperA.get('[data-testid="a"]').text()).toBe('done')
    expect(wrapperB.get('[data-testid="b"]').text()).toBe('done')
  })

  test('unwraps ref(atom) via toRaw in useAtomValue and useSetAtom', async () => {
    const atomRef = ref(atom('init'))
    const store = createStore()

    const wrapper = mount(
      defineComponent({
        setup() {
          const val = useAtomValue(atomRef, { store })
          const setVal = useSetAtom(atomRef, { store })
          return () =>
            h('div', [
              h('span', { 'data-testid': 'val' }, val.value),
              h('button', { onClick: () => setVal('next') }, 'set'),
            ])
        },
      }),
    )

    expect(wrapper.get('[data-testid="val"]').text()).toBe('init')
    await wrapper.get('button').trigger('click')
    expect(wrapper.get('[data-testid="val"]').text()).toBe('next')
  })
})
