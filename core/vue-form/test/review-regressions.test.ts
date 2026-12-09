import { describe, expect, jest, test } from '@jest/globals'
import { mount } from '@vue/test-utils'
import type { WritableComputedRef } from 'vue'
import { defineComponent, h, nextTick, ref, watch } from 'vue'
import { Form, FormItem, useFieldValue, useForm, useFormValues } from '../src'

describe('@einfach/vue-form review regressions', () => {
  test('handles numeric field name 0 without overwriting whole form', () => {
    const form = useForm({ initialValues: ['a', 'b'] })
    form.setFieldValue(0, 'x')
    expect(form.getFieldsValue(true)).toEqual(['x', 'b'])
    expect(form.getFieldValue(0)).toBe('x')
  })

  test('validates and displays errors for nested array NamePath even with fresh array instances', async () => {
    const form = useForm({ initialValues: { user: { title: '' } } })

    const wrapper = mount(Form, {
      props: { formInstance: form },
      slots: {
        default: () =>
          h(
            FormItem,
            {
              name: ['user', 'title'],
              label: '头衔',
              dataTestid: 'title',
              rules: [{ required: true }],
            },
            {
              default: ({ value }: { value: string }) => h('span', value),
            },
          ),
      },
    })

    // Validate using a fresh array instance with identical path segments
    expect(await form.validateField(['user', 'title'])).toBe(false)
    await nextTick()
    expect(wrapper.get('[data-testid="title-error"]').text()).toBe('头衔请输入')
  })

  test('discards stale async validation results when newer validation runs or field unmounts', async () => {
    let resolveSlow!: (v?: unknown) => void
    let callCount = 0
    const form = useForm({ initialValues: { name: 'bad' } })
    const mounted = ref(true)

    const App = defineComponent({
      setup() {
        return () =>
          h(
            Form,
            { formInstance: form },
            {
              default: () =>
                mounted.value
                  ? h(
                      FormItem,
                      {
                        name: 'name',
                        rules: [
                          {
                            validator: (_rule, value) => {
                              callCount += 1
                              if (callCount === 1) {
                                return new Promise((_resolve, reject) => {
                                  resolveSlow = () => reject('old error')
                                })
                              }
                              return value === 'ok' ? Promise.resolve() : Promise.reject('new error')
                            },
                          },
                        ],
                      },
                      { default: () => h('span') },
                    )
                  : null,
            },
          )
      },
    })

    mount(App)

    const slowPromise = form.validateField('name')
    form.setFieldValue('name', 'ok')
    await form.validateField('name')
    expect(form.getFieldMessage('name')?.error).toBeUndefined()

    // Old validation rejects later - must NOT overwrite newer valid state
    resolveSlow()
    await slowPromise
    expect(form.getFieldMessage('name')?.error).toBeUndefined()

    // Also test unmounting while async validation is in flight
    callCount = 0
    const inFlight = form.validateField('name')
    mounted.value = false
    await nextTick()
    resolveSlow()
    await inFlight
    expect(form.getFieldMessage('name')).toBeUndefined()
  })

  test('executes onBlur rule even when onChange rule precedes it, and validates via model', async () => {
    const form = useForm({ initialValues: { code: '' } })

    const wrapper = mount(Form, {
      props: { formInstance: form },
      slots: {
        default: () =>
          h(
            FormItem,
            {
              name: 'code',
              label: '编码',
              dataTestid: 'code',
              rules: [
                { min: 2, validateTrigger: 'onChange', message: '太短' },
                { required: true, validateTrigger: 'onBlur', message: '失焦必填' },
              ],
            },
            {
              default: ({
                model,
                methods,
              }: {
                model: WritableComputedRef<string>
                methods: Record<string, () => Promise<boolean>>
              }) =>
                h('input', {
                  'data-testid': 'code-input',
                  value: model.value,
                  onInput: (e: Event) => {
                    model.value = (e.target as HTMLInputElement).value
                  },
                  onBlur: () => methods.onBlur?.(),
                }),
            },
          ),
      },
    })

    const input = wrapper.get('[data-testid="code-input"]')
    await input.trigger('blur')
    await new Promise((resolve) => setTimeout(resolve, 0))
    await nextTick()
    expect(wrapper.get('[data-testid="code-error"]').text()).toBe('失焦必填')

    // Writing via model triggers onChange validation and clears blur error when valid
    await input.setValue('abc')
    await new Promise((resolve) => setTimeout(resolve, 0))
    await nextTick()
    expect(wrapper.find('[data-testid="code-error"]').exists()).toBe(false)
  })

  test('keeps validation rules when one of two FormItems with the same name unmounts', async () => {
    const form = useForm({ initialValues: { shared: '' } })
    const showFirst = ref(true)

    const App = defineComponent({
      setup() {
        return () =>
          h(
            Form,
            { formInstance: form },
            {
              default: () => [
                showFirst.value
                  ? h(
                      FormItem,
                      { name: 'shared', rules: [{ required: true, message: 'required' }] },
                      { default: () => h('span') },
                    )
                  : null,
                h(
                  FormItem,
                  { name: 'shared', rules: [{ required: true, message: 'required' }] },
                  { default: () => h('span') },
                ),
              ],
            },
          )
      },
    })

    mount(App)
    showFirst.value = false
    await nextTick()

    expect(await form.validateFields()).toBe(false)
    expect(form.getFieldMessage('shared')?.error).toEqual(['required'])
  })

  test('works even when FormInstance is stored inside a reactive Vue ref', async () => {
    const formRef = ref(useForm({ initialValues: { title: 'init' } }))

    const wrapper = mount(
      defineComponent({
        setup() {
          return () =>
            h(
              Form,
              { formInstance: formRef.value },
              {
                default: () =>
                  h(
                    FormItem,
                    { name: 'title' },
                    {
                      default: ({ value }: { value: string }) =>
                        h('span', { 'data-testid': 'title' }, value),
                    },
                  ),
              },
            )
        },
      }),
    )

    expect(wrapper.get('[data-testid="title"]').text()).toBe('init')
    formRef.value.setFieldValue('title', 'next')
    await nextTick()
    expect(wrapper.get('[data-testid="title"]').text()).toBe('next')
  })

  test('switches FormItem name prop dynamically', async () => {
    const form = useForm({ initialValues: { first: '111', second: '222' } })
    const activeName = ref<'first' | 'second'>('first')

    const wrapper = mount(
      defineComponent({
        setup() {
          return () =>
            h(
              Form,
              { formInstance: form },
              {
                default: () =>
                  h(
                    FormItem,
                    { name: activeName.value },
                    {
                      default: ({
                        value,
                        onChange,
                      }: {
                        value: string
                        onChange: (v: string) => void
                      }) =>
                        h('input', {
                          'data-testid': 'dyn-input',
                          value,
                          onInput: (e: Event) => onChange((e.target as HTMLInputElement).value),
                        }),
                    },
                  ),
              },
            )
        },
      }),
    )

    const input = wrapper.get('[data-testid="dyn-input"]')
    expect((input.element as HTMLInputElement).value).toBe('111')

    activeName.value = 'second'
    await nextTick()
    expect((input.element as HTMLInputElement).value).toBe('222')

    await input.setValue('222-edited')
    expect(form.getFieldValue('second')).toBe('222-edited')
    expect(form.getFieldValue('first')).toBe('111')
  })

  test('switches Form formInstance prop dynamically', async () => {
    const formA = useForm({ initialValues: { title: 'Form A' } })
    const formB = useForm({ initialValues: { title: 'Form B' } })
    const activeForm = ref(formA)

    const wrapper = mount(
      defineComponent({
        setup() {
          return () =>
            h(
              Form,
              { formInstance: activeForm.value },
              {
                default: () =>
                  h(
                    FormItem,
                    { name: 'title' },
                    {
                      default: ({
                        value,
                        onChange,
                      }: {
                        value: string
                        onChange: (v: string) => void
                      }) =>
                        h('input', {
                          'data-testid': 'form-input',
                          value,
                          onInput: (e: Event) => onChange((e.target as HTMLInputElement).value),
                        }),
                    },
                  ),
              },
            )
        },
      }),
    )

    const input = wrapper.get('[data-testid="form-input"]')
    expect((input.element as HTMLInputElement).value).toBe('Form A')

    activeForm.value = formB
    await nextTick()
    expect((input.element as HTMLInputElement).value).toBe('Form B')

    await input.setValue('Form B edited')
    expect(formB.getFieldValue('title')).toBe('Form B edited')
    expect(formA.getFieldValue('title')).toBe('Form A')
  })

  test('stale validateFields does not return true when newer validation failed', async () => {
    let resolveSlow!: () => void
    let call = 0
    const form = useForm({ initialValues: { name: 'ok' } })

    mount(Form, {
      props: { formInstance: form },
      slots: {
        default: () =>
          h(
            FormItem,
            {
              name: 'name',
              rules: [
                {
                  validator: (_rule, value) => {
                    call += 1
                    if (call === 1) {
                      return new Promise<void>((resolve) => {
                        resolveSlow = () => resolve()
                      })
                    }
                    return value === 'ok' ? Promise.resolve() : Promise.reject('invalid')
                  },
                },
              ],
            },
            { default: () => h('span') },
          ),
      },
    })

    const staleSubmit = form.validateFields()
    form.setFieldValue('name', 'bad')
    expect(await form.validateFields()).toBe(false)

    resolveSlow()
    expect(await staleSubmit).toBe(false)
  })

  test('keeps useFieldValue consistent with synchronous watch secondary setFieldValue', () => {
    const form = useForm({ initialValues: { x: 0 } })
    let xVal!: ReturnType<typeof useFieldValue<number>>

    mount(
      defineComponent({
        setup() {
          xVal = useFieldValue<number>('x', { formInstance: form })
          const values = useFormValues(form)
          watch(
            values,
            (v) => {
              if (v.x === 1) {
                form.setFieldValue('x', 2)
              }
            },
            { flush: 'sync' },
          )
          return () => h('span')
        },
      }),
    )

    form.setFieldValue('x', 1)
    expect(form.getFieldValue('x')).toBe(2)
    expect(xVal.value).toBe(2)
  })

  test('merges rules from multiple FormItems with the same name', async () => {
    const form = useForm({ initialValues: { code: '' } })

    mount(Form, {
      props: { formInstance: form },
      slots: {
        default: () => [
          h(
            FormItem,
            { name: 'code', rules: [{ required: true, message: 'required' }] },
            { default: () => h('span') },
          ),
          h(
            FormItem,
            { name: 'code', rules: [{ max: 3, message: 'max3' }] },
            { default: () => h('span') },
          ),
        ],
      },
    })

    expect(await form.validateFields()).toBe(false)
    expect(form.getFieldMessage('code')?.error).toEqual(['required'])

    form.setFieldValue('code', '1234')
    expect(await form.validateFields()).toBe(false)
    expect(form.getFieldMessage('code')?.error).toEqual(['max3'])
  })

  test('releases unmounted field atoms from _fieldAtomMap', async () => {
    const form = useForm({ initialValues: { f0: 0 } })
    const activeName = ref('f0')

    mount(
      defineComponent({
        setup() {
          const v = useFieldValue(() => activeName.value, { formInstance: form })
          return () => h('span', String(v.value))
        },
      }),
    )

    expect(form._fieldAtomMap.size).toBe(1)
    for (let i = 1; i <= 50; i += 1) {
      activeName.value = `f${i}`
      await nextTick()
    }
    expect(form._fieldAtomMap.size).toBe(1)
  })

  test('handles global regex, warningOnly custom validator, and multi-trigger deduplication', async () => {
    const customSpy = jest.fn(async () => Promise.reject('warn msg'))
    const form = useForm({ initialValues: { tag: 'abc' } })

    mount(Form, {
      props: { formInstance: form },
      slots: {
        default: () =>
          h(
            FormItem,
            {
              name: 'tag',
              rules: [
                { pattern: /^abc$/g, message: 'bad' },
                {
                  validateTrigger: ['onChange', 'onBlur'],
                  warningOnly: true,
                  validator: customSpy,
                },
              ],
            },
            { default: () => h('span') },
          ),
      },
    })

    expect(await form.validateFields()).toBe(true)
    expect(await form.validateFields()).toBe(true)
    expect(await form.validateFields()).toBe(true)
    expect(customSpy).toHaveBeenCalledTimes(3)
    expect(form.getFieldMessage('tag')?.warn).toEqual(['warn msg'])
  })
})
