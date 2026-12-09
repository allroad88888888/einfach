import { describe, expect, test } from '@jest/globals'
import { mount } from '@vue/test-utils'
import { defineComponent, h, nextTick } from 'vue'
import { atom, createStore, loadable, useLoadable, useSetAtom } from '../src'

describe('@einfach/vue loadable', () => {
  test('tracks loading, hasData, and refresh on async derived atom', async () => {
    const idAtom = atom(1)
    const profileAtom = atom(async (getter) => {
      const id = getter(idAtom)
      return { id, name: `User-${id}` }
    })
    const profileLoadableAtom = loadable(profileAtom)
    const store = createStore()

    const Comp = defineComponent({
      setup() {
        const state = useLoadable(profileLoadableAtom, { store })
        const setId = useSetAtom(idAtom, { store })

        return () =>
          h('div', [
            h('span', { 'data-testid': 'status' }, state.value.status),
            h('span', { 'data-testid': 'name' }, state.value.data?.name ?? ''),
            h('button', { 'data-testid': 'next', onClick: () => setId(2) }, 'next'),
          ])
      },
    })

    const wrapper = mount(Comp)
    expect(wrapper.get('[data-testid="status"]').text()).toBe('loading')

    await new Promise((resolve) => setTimeout(resolve, 10))
    await nextTick()
    expect(wrapper.get('[data-testid="status"]').text()).toBe('hasData')
    expect(wrapper.get('[data-testid="name"]').text()).toBe('User-1')

    await wrapper.get('[data-testid="next"]').trigger('click')
    expect(wrapper.get('[data-testid="status"]').text()).toBe('loading')

    await new Promise((resolve) => setTimeout(resolve, 10))
    await nextTick()
    expect(wrapper.get('[data-testid="status"]').text()).toBe('hasData')
    expect(wrapper.get('[data-testid="name"]').text()).toBe('User-2')
  })

  test('tracks hasError when async derived atom rejects', async () => {
    const failingAtom = atom(async () => {
      throw new Error('boom')
    })
    const failingLoadable = loadable(failingAtom)
    const store = createStore()

    const Comp = defineComponent({
      setup() {
        const state = useLoadable(failingLoadable, { store })
        return () =>
          h('div', [
            h('span', { 'data-testid': 'status' }, state.value.status),
            h('span', { 'data-testid': 'error' }, state.value.error?.message ?? ''),
          ])
      },
    })

    const wrapper = mount(Comp)
    expect(wrapper.get('[data-testid="status"]').text()).toBe('loading')

    await new Promise((resolve) => setTimeout(resolve, 10))
    await nextTick()
    expect(wrapper.get('[data-testid="status"]').text()).toBe('hasError')
    expect(wrapper.get('[data-testid="error"]').text()).toBe('boom')
  })
})
