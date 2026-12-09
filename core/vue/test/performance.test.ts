import { describe, expect, jest, test } from '@jest/globals'
import { mount } from '@vue/test-utils'
import type { ShallowRef } from 'vue'
import { defineComponent, effectScope, h, nextTick } from 'vue'
import type { Store } from '../src'
import { atom, createStore, Provider, useAtom, useAtomValue } from '../src'

function observeStoreNotifications() {
  const base = createStore()
  const notified = jest.fn()
  const store: Store = {
    ...base,
    sub(source, listener) {
      return base.sub(source, () => {
        notified(source)
        listener()
      })
    },
  }
  return { store, notified }
}

describe('@einfach/vue subscription performance', () => {
  test('notifies and renders only the readers of changed atoms in a large tree', async () => {
    const sources = Array.from({ length: 256 }, () => atom(0))
    const unrelated = atom(0)
    const renders = sources.map(() => 0)
    const { store, notified } = observeStoreNotifications()
    const Reader = defineComponent({
      props: { index: { type: Number, required: true } },
      setup(props) {
        const value = useAtomValue(sources[props.index])
        return () => {
          renders[props.index] += 1
          return h('output', String(value.value))
        }
      },
    })
    const wrapper = mount(Provider, {
      props: { store },
      slots: { default: () => sources.map((_, index) => h(Reader, { key: index, index })) },
    })
    try {
      expect(renders).toEqual(sources.map(() => 1))
      store.setter(unrelated, 1)
      await nextTick()
      expect(notified).not.toHaveBeenCalled()
      expect(renders).toEqual(sources.map(() => 1))

      const changed = [0, 128, 255]
      for (const index of changed) {
        store.setter(sources[index], 1)
      }
      await nextTick()
      expect(notified.mock.calls).toEqual(changed.map((index) => [sources[index]]))
      expect(renders).toEqual(sources.map((_, index) => (changed.includes(index) ? 2 : 1)))
      expect(wrapper.findAll('output').map((node) => node.text())).toEqual(
        sources.map((_, index) => (changed.includes(index) ? '1' : '0')),
      )
    } finally {
      wrapper.unmount()
    }
  })

  test('skips renders when a derived value stays equal across source updates', async () => {
    const store = createStore()
    const source = atom(0)
    const overLimit = atom((get) => get(source) >= 100)
    const render = jest.fn((value: boolean) => h('output', String(value)))
    const wrapper = mount(
      defineComponent(() => {
        const value = useAtomValue(overLimit, { store })
        return () => render(value.value)
      }),
    )
    try {
      for (let n = 1; n < 100; n += 1) {
        store.setter(source, n)
      }
      await nextTick()
      expect(render.mock.calls).toEqual([[false]])
      store.setter(source, 100)
      await nextTick()
      expect(render.mock.calls).toEqual([[false], [true]])
      expect(wrapper.text()).toBe('true')
    } finally {
      wrapper.unmount()
    }
  })

  test('exposes synchronous writes and renders the final value once per Vue tick', async () => {
    const store = createStore()
    const count = atom(0)
    const render = jest.fn((value: number) => h('output', String(value)))
    let counter!: ReturnType<typeof useAtom<typeof count>>
    const wrapper = mount(
      defineComponent(() => {
        counter = useAtom(count, { store })
        return () => render(counter[0].value)
      }),
    )
    try {
      const [value, setCount] = counter
      const batchSize = 500
      for (const start of [0, batchSize]) {
        const end = start + batchSize
        for (let n = 0; n < batchSize; n += 1) {
          setCount((current) => current + 1)
        }
        expect(value.value).toBe(end)
        expect(wrapper.text()).toBe(String(start))
        await nextTick()
        expect(wrapper.text()).toBe(String(end))
      }
      expect(render.mock.calls).toEqual([[0], [500], [1000]])
    } finally {
      wrapper.unmount()
    }
  })

  test('unmount and scope disposal each detach only their own atom subscriptions', async () => {
    const { store, notified } = observeStoreNotifications()
    const source = atom(0)
    const scope = effectScope()
    const scoped = scope.run(() => useAtomValue(source, { store }))!
    let mounted!: Readonly<ShallowRef<number>>
    const render = jest.fn((value: number) => h('output', String(value)))
    const wrapper = mount(
      defineComponent(() => {
        mounted = useAtomValue(source, { store })
        return () => render(mounted.value)
      }),
    )
    try {
      try {
        store.setter(source, 1)
        expect([mounted.value, scoped.value]).toEqual([1, 1])
      } finally {
        wrapper.unmount()
      }
      notified.mockClear()
      store.setter(source, 2)
      await nextTick()
      expect(notified).toHaveBeenCalledTimes(1)
      expect([mounted.value, scoped.value]).toEqual([1, 2])
      expect(render.mock.calls).toEqual([[0]])
    } finally {
      scope.stop()
    }
    notified.mockClear()
    store.setter(source, 3)
    expect(notified).not.toHaveBeenCalled()
    expect([mounted.value, scoped.value]).toEqual([1, 2])
    expect(store.getter(source)).toBe(3)
  })
})
