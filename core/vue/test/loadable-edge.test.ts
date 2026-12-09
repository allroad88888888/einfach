import { describe, expect, test } from '@jest/globals'
import { mount } from '@vue/test-utils'
import { defineComponent, h, nextTick } from 'vue'
import { atom, createStore, loadable, useLoadable, useSetAtom } from '../src'

describe('@einfach/vue loadable edge cases', () => {
  test('prevents stale slow promise from overwriting newer fast promise', async () => {
    const queryAtom = atom('slow')
    const resolvers: Record<string, (val: string) => void> = {}

    const resultAtom = atom((getter) => {
      const q = getter(queryAtom)
      return new Promise<string>((resolve) => {
        resolvers[q] = resolve
      })
    })
    const resultLoadable = loadable(resultAtom)
    const store = createStore()

    const Comp = defineComponent({
      setup() {
        const state = useLoadable(resultLoadable, { store })
        const setQuery = useSetAtom(queryAtom, { store })
        return () =>
          h('div', [
            h('span', { 'data-testid': 'status' }, state.value.status),
            h('span', { 'data-testid': 'data' }, state.value.data ?? ''),
            h('button', { 'data-testid': 'switch', onClick: () => setQuery('fast') }, 'switch'),
          ])
      },
    })

    const wrapper = mount(Comp)
    expect(wrapper.get('[data-testid="status"]').text()).toBe('loading')

    await wrapper.get('[data-testid="switch"]').trigger('click')
    expect(wrapper.get('[data-testid="status"]').text()).toBe('loading')

    // Fast resolves first
    resolvers.fast('fast-result')
    await new Promise((resolve) => setTimeout(resolve, 10))
    await nextTick()
    expect(wrapper.get('[data-testid="status"]').text()).toBe('hasData')
    expect(wrapper.get('[data-testid="data"]').text()).toBe('fast-result')

    // Slow resolves later - must NOT overwrite fast-result
    resolvers.slow('slow-result')
    await new Promise((resolve) => setTimeout(resolve, 10))
    await nextTick()
    expect(wrapper.get('[data-testid="data"]').text()).toBe('fast-result')
  })

  test('supports multiple components sharing the same loadable atom', async () => {
    const dataAtom = atom(async () => 'shared-value')
    const dataLoadable = loadable(dataAtom)
    const store = createStore()

    const Reader = defineComponent({
      props: { id: { type: String, required: true } },
      setup(props) {
        const state = useLoadable(dataLoadable, { store })
        return () => h('span', { 'data-testid': props.id }, state.value.data ?? state.value.status)
      },
    })

    const wrapper = mount(
      defineComponent({
        setup() {
          return () => h('div', [h(Reader, { id: 'a' }), h(Reader, { id: 'b' })])
        },
      }),
    )

    expect(wrapper.get('[data-testid="a"]').text()).toBe('loading')
    expect(wrapper.get('[data-testid="b"]').text()).toBe('loading')

    await new Promise((resolve) => setTimeout(resolve, 10))
    await nextTick()

    expect(wrapper.get('[data-testid="a"]').text()).toBe('shared-value')
    expect(wrapper.get('[data-testid="b"]').text()).toBe('shared-value')
  })
})
