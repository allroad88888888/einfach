import { describe, expect, test } from '@jest/globals'
import { mount } from '@vue/test-utils'
import { defineComponent, effectScope, h, nextTick } from 'vue'
import {
  Provider,
  atom,
  createEinfachPlugin,
  createStore,
  useAtom,
  useAtomModel,
  useAtomValue,
  useSetAtom,
  useStore,
} from '../src'

describe('@einfach/vue', () => {
  test('reads and updates atom via useAtomValue and useSetAtom inside Provider', async () => {
    const countAtom = atom(1)
    const doubledAtom = atom((getter) => getter(countAtom) * 2)
    const store = createStore()

    const Counter = defineComponent({
      setup() {
        const count = useAtomValue(countAtom)
        const doubled = useAtomValue(doubledAtom)
        const setCount = useSetAtom(countAtom)

        return () =>
          h('div', [
            h('span', { 'data-testid': 'count' }, String(count.value)),
            h('span', { 'data-testid': 'doubled' }, String(doubled.value)),
            h(
              'button',
              {
                'data-testid': 'inc',
                onClick: () => setCount((prev) => prev + 1),
              },
              'inc',
            ),
          ])
      },
    })

    const wrapper = mount(Provider, {
      props: { store },
      slots: {
        default: () => h(Counter),
      },
    })

    expect(wrapper.get('[data-testid="count"]').text()).toBe('1')
    expect(wrapper.get('[data-testid="doubled"]').text()).toBe('2')

    await wrapper.get('[data-testid="inc"]').trigger('click')
    expect(wrapper.get('[data-testid="count"]').text()).toBe('2')
    expect(wrapper.get('[data-testid="doubled"]').text()).toBe('4')
  })

  test('supports createEinfachPlugin and useStore', () => {
    const store = createStore()
    let resolvedStore: ReturnType<typeof useStore> | undefined

    const App = defineComponent({
      setup() {
        resolvedStore = useStore()
        return () => h('div', 'ok')
      },
    })

    mount(App, {
      global: {
        plugins: [createEinfachPlugin(store)],
      },
    })

    expect(resolvedStore).toBe(store)
  })

  test('supports useAtom tuple and command atom', async () => {
    const qtyAtom = atom(2)
    const addAtom = atom(null, (getter, setter, delta: number) => {
      setter(qtyAtom, getter(qtyAtom) + delta)
    })
    const store = createStore()

    const Comp = defineComponent({
      setup() {
        const [qty, setQty] = useAtom(qtyAtom, { store })
        const add = useSetAtom(addAtom, { store })

        return () =>
          h('div', [
            h('span', { 'data-testid': 'qty' }, String(qty.value)),
            h('button', { 'data-testid': 'set', onClick: () => setQty(5) }, 'set'),
            h('button', { 'data-testid': 'add', onClick: () => add(3) }, 'add'),
          ])
      },
    })

    const wrapper = mount(Comp)
    expect(wrapper.get('[data-testid="qty"]').text()).toBe('2')

    await wrapper.get('[data-testid="set"]').trigger('click')
    expect(wrapper.get('[data-testid="qty"]').text()).toBe('5')

    await wrapper.get('[data-testid="add"]').trigger('click')
    expect(wrapper.get('[data-testid="qty"]').text()).toBe('8')
  })

  test('supports useAtomModel for v-model style two-way binding', async () => {
    const nameAtom = atom('Ada')
    const store = createStore()

    const Comp = defineComponent({
      setup() {
        const name = useAtomModel(nameAtom, { store })
        return () =>
          h('input', {
            value: name.value,
            onInput: (e: Event) => {
              name.value = (e.target as HTMLInputElement).value
            },
          })
      },
    })

    const wrapper = mount(Comp)
    const input = wrapper.get('input')
    expect((input.element as HTMLInputElement).value).toBe('Ada')

    await input.setValue('Grace')
    expect(store.getter(nameAtom)).toBe('Grace')
    await nextTick()
    expect((input.element as HTMLInputElement).value).toBe('Grace')
  })

  test('unsubscribes when effectScope is disposed', () => {
    const countAtom = atom(0)
    const store = createStore()
    const scope = effectScope()

    let observed = -1
    scope.run(() => {
      const count = useAtomValue(countAtom, { store })
      observed = count.value
    })

    expect(observed).toBe(0)
    scope.stop()

    store.setter(countAtom, 10)
    expect(store.getter(countAtom)).toBe(10)
  })
})
