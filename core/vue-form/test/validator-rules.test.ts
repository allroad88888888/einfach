import { describe, expect, test } from '@jest/globals'
import { mount } from '@vue/test-utils'
import { defineComponent, h, nextTick } from 'vue'
import { Form, FormItem, useForm } from '../src'

describe('@einfach/vue-form validation rules', () => {
  test('validates required, pattern, len, min, max, enum, transform, and warningOnly', async () => {
    const form = useForm({
      initialValues: {
        code: '   ',
        age: 10,
        role: 'guest',
        nickname: 'ok',
        tag: 'ab',
      },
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
                    name: 'code',
                    label: '编码',
                    rules: [
                      {
                        required: true,
                        transform: (v: string) => (typeof v === 'string' ? v.trim() : v),
                      },
                      { pattern: /^[A-Z]+$/, message: '${label}必须为大写字母' },
                    ],
                  },
                  { default: () => h('span') },
                ),
                h(
                  FormItem,
                  {
                    name: 'age',
                    label: '年龄',
                    rules: [{ min: 18 }, { max: 60 }],
                  },
                  { default: () => h('span') },
                ),
                h(
                  FormItem,
                  {
                    name: 'role',
                    label: '角色',
                    rules: [{ enum: ['admin', 'user'] }],
                  },
                  { default: () => h('span') },
                ),
                h(
                  FormItem,
                  {
                    name: 'tag',
                    label: '标签',
                    rules: [{ len: 3 }],
                  },
                  { default: () => h('span') },
                ),
                h(
                  FormItem,
                  {
                    name: 'nickname',
                    label: '昵称',
                    rules: [{ min: 5, warningOnly: true, message: '${label}建议不少于5个字符' }],
                  },
                  { default: () => h('span') },
                ),
              ],
            },
          )
      },
    })

    mount(App)

    const valid = await form.validateFields()
    expect(valid).toBe(false)
    expect(form.getFieldMessage('code')?.error).toEqual(['编码请输入'])
    expect(form.getFieldMessage('age')?.error).toEqual(['年龄小于18'])
    expect(form.getFieldMessage('role')?.error).toEqual(['角色不在[admin,user]的范围内'])
    expect(form.getFieldMessage('tag')?.error).toEqual(['标签须为3个字符'])
    expect(form.getFieldMessage('nickname')?.warn).toEqual(['昵称建议不少于5个字符'])
    expect(form.getFieldMessage('nickname')?.error).toBeUndefined()

    form.setFieldValue('code', 'abc')
    await form.validateField('code')
    expect(form.getFieldMessage('code')?.error).toEqual(['编码必须为大写字母'])

    form.setFieldValue('code', 'ABC')
    form.setFieldValue('age', 25)
    form.setFieldValue('role', 'admin')
    form.setFieldValue('tag', 'xyz')

    // warningOnly must not block form validation
    expect(await form.validateFields()).toBe(true)

    form.setFieldValue('age', 80)
    expect(await form.validateFields()).toBe(false)
    expect(form.getFieldMessage('age')?.error).toEqual(['年龄大于60'])
  })

  test('supports custom async validator with cross-field values and validateTrigger onBlur', async () => {
    const form = useForm({
      initialValues: {
        password: 'secret',
        confirm: 'wrong',
      },
    })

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
                    name: 'confirm',
                    label: '确认密码',
                    dataTestid: 'confirm',
                    rules: [
                      {
                        validateTrigger: 'onBlur',
                        validator: async (_rule, value, { values }) => {
                          if (value !== values.password) {
                            return Promise.reject('两次密码不一致')
                          }
                          return Promise.resolve()
                        },
                      },
                    ],
                  },
                  {
                    default: ({
                      value,
                      onChange,
                      methods,
                    }: {
                      value: string
                      onChange: (v: string) => void
                      methods: Record<string, () => Promise<boolean>>
                    }) =>
                      h('input', {
                        'data-testid': 'confirm-input',
                        value,
                        onInput: (e: Event) => onChange((e.target as HTMLInputElement).value),
                        onBlur: () => methods.onBlur?.(),
                      }),
                  },
                ),
            },
          )
      },
    })

    const wrapper = mount(App)
    const input = wrapper.get('[data-testid="confirm-input"]')

    // Changing input does not trigger onBlur rule immediately
    await input.setValue('mismatch')
    await new Promise((resolve) => setTimeout(resolve, 0))
    await nextTick()
    expect(wrapper.find('[data-testid="confirm-error"]').exists()).toBe(false)

    // Blur triggers validation
    await input.trigger('blur')
    await new Promise((resolve) => setTimeout(resolve, 0))
    await nextTick()
    expect(wrapper.get('[data-testid="confirm-error"]').text()).toBe('两次密码不一致')

    await input.setValue('secret')
    await input.trigger('blur')
    await new Promise((resolve) => setTimeout(resolve, 0))
    await nextTick()
    expect(wrapper.find('[data-testid="confirm-error"]').exists()).toBe(false)
  })
})
