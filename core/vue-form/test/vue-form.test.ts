import { describe, expect, jest, test } from '@jest/globals'
import { mount } from '@vue/test-utils'
import { defineComponent, h, nextTick, ref } from 'vue'
import { Form, FormItem, useField, useForm, useFormValues } from '../src'

describe('@einfach/vue-form', () => {
  test('manages form values, onValuesChange, and resetValues', () => {
    const onValuesChange = jest.fn()
    const form = useForm({
      initialValues: { user: { name: 'Ada' } },
      onValuesChange,
    })

    expect(form.getFieldValue(['user', 'name'])).toBe('Ada')

    form.setFieldValue(['user', 'name'], 'Grace')
    expect(form.getFieldValue(['user', 'name'])).toBe('Grace')
    expect(onValuesChange).toHaveBeenCalledWith(
      { name: ['user', 'name'], value: 'Grace' },
      { user: { name: 'Grace' } },
    )

    expect(form.getFieldsValue(true)).toEqual({ user: { name: 'Grace' } })
    expect(form.getFieldsValue([['user', 'name']])).toEqual(['Grace'])

    form.resetValues({ user: { name: 'Linus' } })
    expect(form.getFieldValue(['user', 'name'])).toBe('Linus')
  })

  test('renders Form and FormItem with scoped slots and validates onChange / validateFields', async () => {
    const form = useForm({
      initialValues: { username: '' },
    })

    const App = defineComponent({
      setup() {
        const allValues = useFormValues(form)

        return () =>
          h(
            Form,
            { formInstance: form },
            {
              default: () => [
                h(
                  FormItem,
                  {
                    name: 'username',
                    label: '用户名',
                    dataTestid: 'username-item',
                    rules: [{ required: true }, { min: 3 }],
                  },
                  {
                    default: ({
                      value,
                      onChange,
                    }: {
                      value: string
                      onChange: (val: string) => void
                    }) =>
                      h('input', {
                        'data-testid': 'username-input',
                        value: value ?? '',
                        onInput: (e: Event) => onChange((e.target as HTMLInputElement).value),
                      }),
                  },
                ),
                h('div', { 'data-testid': 'preview' }, allValues.value.username ?? ''),
              ],
            },
          )
      },
    })

    const wrapper = mount(App)
    const input = wrapper.get('[data-testid="username-input"]')

    const validBefore = await form.validateFields()
    await nextTick()
    expect(validBefore).toBe(false)
    expect(wrapper.get('[data-testid="username-item-error"]').text()).toBe('用户名请输入')

    await input.setValue('ab')
    await new Promise((resolve) => setTimeout(resolve, 0))
    await nextTick()
    expect(wrapper.get('[data-testid="preview"]').text()).toBe('ab')
    expect(wrapper.get('[data-testid="username-item-error"]').text()).toBe('用户名小于3')

    await input.setValue('alice')
    await new Promise((resolve) => setTimeout(resolve, 0))
    await nextTick()
    expect(wrapper.find('[data-testid="username-item-error"]').exists()).toBe(false)
    expect(await form.validateFields()).toBe(true)
  })

  test('supports useField model for two-way binding', async () => {
    const form = useForm({ initialValues: { email: 'a@b.com' } })

    const FieldComp = defineComponent({
      setup() {
        const { model } = useField<string>('email', { formInstance: form })
        return () =>
          h('input', {
            'data-testid': 'email',
            value: model.value,
            onInput: (e: Event) => {
              model.value = (e.target as HTMLInputElement).value
            },
          })
      },
    })

    const wrapper = mount(FieldComp)
    const input = wrapper.get('[data-testid="email"]')
    expect((input.element as HTMLInputElement).value).toBe('a@b.com')

    await input.setValue('x@y.com')
    expect(form.getFieldValue('email')).toBe('x@y.com')
  })

  test('cleans up validation rules when dynamic FormItem unmounts', async () => {
    const form = useForm()
    const showField = ref(true)

    const App = defineComponent({
      setup() {
        return () =>
          h(
            Form,
            { formInstance: form },
            {
              default: () =>
                showField.value
                  ? h(
                      FormItem,
                      {
                        name: 'secret',
                        label: 'Secret',
                        rules: [{ required: true }],
                      },
                      {
                        default: ({
                          value,
                          onChange,
                        }: {
                          value: string
                          onChange: (val: string) => void
                        }) =>
                          h('input', {
                            value: value ?? '',
                            onInput: (e: Event) => onChange((e.target as HTMLInputElement).value),
                          }),
                      },
                    )
                  : null,
            },
          )
      },
    })

    mount(App)
    expect(await form.validateFields()).toBe(false)

    showField.value = false
    await nextTick()
    expect(await form.validateFields()).toBe(true)
  })
})
