import { describe, expect, jest, test } from '@jest/globals'
import { mount } from '@vue/test-utils'
import type { ShallowRef } from 'vue'
import { computed, defineComponent, effectScope, h, isProxy, nextTick, watch } from 'vue'
import {
  Provider,
  atom,
  createStore,
  defaultStore,
  useAtomModel,
  useAtomValue,
  useSetAtom,
  useStore,
} from '../src'

describe('@einfach/vue Provider, store isolation & Vue reactivity', () => {
  test('nested Provider overrides outer store and explicit options.store takes precedence', () => {
    const outerStore = createStore()
    const innerStore = createStore()
    const explicitStore = createStore()

    const valAtom = atom('default')
    outerStore.setter(valAtom, 'outer')
    innerStore.setter(valAtom, 'inner')
    explicitStore.setter(valAtom, 'explicit')

    const Reader = defineComponent({
      props: {
        label: { type: String, required: true },
        useExplicit: { type: Boolean, default: false },
      },
      setup(props) {
        const val = useAtomValue(valAtom, props.useExplicit ? { store: explicitStore } : {})
        return () => h('span', { 'data-testid': props.label }, val.value)
      },
    })

    const wrapper = mount(Provider, {
      props: { store: outerStore },
      slots: {
        default: () => [
          h(Reader, { label: 'outer' }),
          h(
            Provider,
            { store: innerStore },
            {
              default: () => [
                h(Reader, { label: 'inner' }),
                h(Reader, { label: 'explicit', useExplicit: true }),
              ],
            },
          ),
        ],
      },
    })

    expect(wrapper.get('[data-testid="outer"]').text()).toBe('outer')
    expect(wrapper.get('[data-testid="inner"]').text()).toBe('inner')
    expect(wrapper.get('[data-testid="explicit"]').text()).toBe('explicit')
  })

  test('falls back to defaultStore when no Provider is present', () => {
    let resolved: ReturnType<typeof useStore> | undefined
    const Comp = defineComponent({
      setup() {
        resolved = useStore()
        return () => h('div')
      },
    })

    mount(Comp)
    expect(resolved).toBe(defaultStore)
  })

  test('isolates two independent app trees with separate stores', async () => {
    const countAtom = atom(0)
    const storeA = createStore()
    const storeB = createStore()

    const Counter = defineComponent({
      setup() {
        const count = useAtomValue(countAtom)
        const setCount = useSetAtom(countAtom)
        return () =>
          h('button', { onClick: () => setCount((c) => c + 1) }, String(count.value))
      },
    })

    const appA = mount(Provider, {
      props: { store: storeA },
      slots: { default: () => h(Counter) },
    })
    const appB = mount(Provider, {
      props: { store: storeB },
      slots: { default: () => h(Counter) },
    })

    await appA.get('button').trigger('click')
    await appA.get('button').trigger('click')

    expect(appA.get('button').text()).toBe('2')
    expect(appB.get('button').text()).toBe('0')
  })

  test('preserves shallowRef immutability (does not deep-proxy object values)', () => {
    const userAtom = atom({ profile: { name: 'Ada' } })
    const store = createStore()

    let observedProxy = true
    const scope = effectScope()
    scope.run(() => {
      const user = useAtomValue(userAtom, { store })
      observedProxy = isProxy(user.value)
    })
    scope.stop()

    expect(observedProxy).toBe(false)
  })

  test('integrates with Vue computed and watch across multi-level derived atoms', async () => {
    const priceAtom = atom(10)
    const qtyAtom = atom(2)
    const subtotalAtom = atom((getter) => getter(priceAtom) * getter(qtyAtom))
    const taxAtom = atom((getter) => getter(subtotalAtom) * 0.1)
    const store = createStore()

    const watched: number[] = []
    const scope = effectScope()
    let totalText = ''

    scope.run(() => {
      const subtotal = useAtomValue(subtotalAtom, { store })
      const tax = useAtomValue(taxAtom, { store })
      const total = computed(() => subtotal.value + tax.value)

      watch(
        total,
        (val) => {
          watched.push(val)
          totalText = String(val)
        },
        { immediate: true },
      )
    })

    expect(totalText).toBe('22')
    store.setter(qtyAtom, 5)
    await nextTick()
    expect(totalText).toBe('55')
    expect(watched).toEqual([22, 55])

    scope.stop()
    store.setter(priceAtom, 20)
    await nextTick()
    expect(watched).toEqual([22, 55])
  })

  test('stops updating ShallowRef after effectScope is stopped', () => {
    const countAtom = atom(1)
    const store = createStore()
    const spy = jest.fn()

    const scope = effectScope()
    let countRef: Readonly<ShallowRef<number>> | undefined
    scope.run(() => {
      countRef = useAtomValue(countAtom, { store })
      watch(countRef, spy, { flush: 'sync' })
    })

    store.setter(countAtom, 2)
    expect(spy).toHaveBeenCalledTimes(1)
    expect(countRef?.value).toBe(2)

    scope.stop()
    store.setter(countAtom, 3)
    expect(spy).toHaveBeenCalledTimes(1)
    expect(countRef?.value).toBe(2)
  })

  test('useAtomModel reflects external store updates', async () => {
    const titleAtom = atom('init')
    const store = createStore()
    const scope = effectScope()

    let model!: ReturnType<typeof useAtomModel<string>>
    scope.run(() => {
      model = useAtomModel(titleAtom, { store })
    })

    expect(model.value).toBe('init')
    store.setter(titleAtom, 'external')
    expect(model.value).toBe('external')

    model.value = 'from-model'
    expect(store.getter(titleAtom)).toBe('from-model')

    scope.stop()
  })
})
