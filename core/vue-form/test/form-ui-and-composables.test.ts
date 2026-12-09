import { describe, expect, test } from '@jest/globals'
import { mount } from '@vue/test-utils'
import { defineComponent, h, nextTick, ref } from 'vue'
import { Form, FormItem, useFieldValue, useForm, useGetFormInstance, useSetField } from '../src'

describe('@einfach/vue-form UI slots, props & composables', () => {
  test('supports noStyle and custom #label, #error, #warn slots', async () => {
    const form = useForm({
      initialValues: { bio: '', title: '' },
    })

    const App = defineComponent({
      setup() {
        return () =>
          h(
            Form,
            { formInstance: form },
            {
              default: () => [
                h(
                  FormItem,
                  {
                    name: 'title',
                    noStyle: true,
                    rules: [{ required: true }],
                  },
                  {
                    default: ({ value }: { value: string }) =>
                      h('input', { 'data-testid': 'nostyle-input', value: value ?? '' }),
                  },
                ),
                h(
                  FormItem,
                  {
                    name: 'bio',
                    label: '简介',
                    dataTestid: 'bio',
                    rules: [
                      { required: true, message: '必填项' },
                      { max: 5, warningOnly: true, message: '太长了' },
                    ],
                  },
                  {
                    label: ({ label }: { label: string }) =>
                      h('strong', { 'data-testid': 'custom-label' }, `Custom:${label}`),
                    error: ({ errors }: { errors: string[] }) =>
                      h('span', { 'data-testid': 'custom-error' }, errors.join(',')),
                    warn: ({ warns }: { warns: string[] }) =>
                      h('span', { 'data-testid': 'custom-warn' }, warns.join(',')),
                    default: ({
                      value,
                      onChange,
                    }: {
                      value: string
                      onChange: (v: string) => void
                    }) =>
                      h('input', {
                        'data-testid': 'bio-input',
                        value: value ?? '',
                        onInput: (e: Event) => onChange((e.target as HTMLInputElement).value),
                      }),
                  },
                ),
              ],
            },
          )
      },
    })

    const wrapper = mount(App)
    expect(wrapper.get('[data-testid="custom-label"]').text()).toBe('Custom:简介')
    expect(wrapper.get('[data-testid="nostyle-input"]').element.tagName).toBe('INPUT')

    await form.validateFields()
    await nextTick()
    expect(wrapper.get('[data-testid="custom-error"]').text()).toBe('必填项')

    await wrapper.get('[data-testid="bio-input"]').setValue('123456')
    await new Promise((resolve) => setTimeout(resolve, 0))
    await nextTick()
    expect(wrapper.find('[data-testid="custom-error"]').exists()).toBe(false)
    expect(wrapper.get('[data-testid="custom-warn"]').text()).toBe('太长了')
  })

  test('supports standalone useFieldValue, useSetField and nested NamePath', async () => {
    const form = useForm({
      initialValues: {
        items: [{ title: 'first' }],
      },
    })

    const FieldView = defineComponent({
      setup() {
        const title = useFieldValue<string>(['items', 0, 'title'], { formInstance: form })
        const setTitle = useSetField<string>(['items', 0, 'title'], { formInstance: form })
        return () =>
          h('div', [
            h('span', { 'data-testid': 'title' }, title.value),
            h(
              'button',
              { 'data-testid': 'rename', onClick: () => setTitle('updated') },
              'rename',
            ),
          ])
      },
    })

    const wrapper = mount(FieldView)
    expect(wrapper.get('[data-testid="title"]').text()).toBe('first')

    await wrapper.get('[data-testid="rename"]').trigger('click')
    expect(wrapper.get('[data-testid="title"]').text()).toBe('updated')
    expect(form.getFieldValue(['items', 0, 'title'])).toBe('updated')
  })

  test('throws descriptive error when useGetFormInstance is called without Form or formInstance', () => {
    expect(() => useGetFormInstance()).toThrow(
      'FormInstance not found in context. Please use Form component or provide formInstance.',
    )
  })

  test('updates validation rules reactively when FormItem rules prop changes', async () => {
    const form = useForm({ initialValues: { note: '' } })
    const isRequired = ref(false)

    const App = defineComponent({
      setup() {
        return () =>
          h(
            Form,
            { formInstance: form },
            {
              default: () =>
                h(
                  FormItem,
                  {
                    name: 'note',
                    label: '备注',
                    rules: isRequired.value ? [{ required: true }] : [],
                  },
                  { default: () => h('input') },
                ),
            },
          )
      },
    })

    mount(App)
    expect(await form.validateFields()).toBe(true)

    isRequired.value = true
    await nextTick()
    expect(await form.validateFields()).toBe(false)
    expect(form.getFieldMessage('note')?.error).toEqual(['备注请输入'])
  })
})
