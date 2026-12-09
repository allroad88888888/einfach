import { createStore } from '@einfach/core'
import type { Store } from '@einfach/core'
import { describe, expect, jest, test } from '@jest/globals'
import { mount } from '@vue/test-utils'
import { defineComponent, effectScope, h, nextTick } from 'vue'
import { Form, FormItem, useField, useFieldValue, useForm, useFormValues } from '../src'

function observeForm(initialValues: Record<string, unknown>) {
  const base = createStore()
  const notified = jest.fn()
  const subscriptions = new Set<() => void>()
  const store: Store = {
    ...base,
    sub(source, listener) {
      const unsubscribe = base.sub(source, () => {
        notified()
        listener()
      })
      subscriptions.add(unsubscribe)
      return () => {
        unsubscribe()
        subscriptions.delete(unsubscribe)
      }
    },
  }
  const form = useForm({ initialValues, createFormDataHelpContext: () => ({ _store: store }) })
  return { form, notified, subscriptions }
}

describe('@einfach/vue-form subscription performance', () => {
  test('isolates value and validation updates across a large tree of FormItems', async () => {
    const names = Array.from({ length: 192 }, (_, index) => `field${index}`)
    const initial = Object.fromEntries(names.map((name) => [name, 0]))
    const { form, notified } = observeForm(initial)
    const renders = names.map(() => 0)
    const rules = [{ min: 2, message: 'minimum is two' }]
    const wrapper = mount(Form, {
      props: { formInstance: form },
      slots: {
        default: () =>
          names.map((name, index) =>
            h(
              FormItem,
              { key: name, name, rules },
              {
                default: ({ value }: { value: number }) => {
                  renders[index] += 1
                  return h('output', { id: name }, String(value))
                },
              },
            ),
          ),
      },
    })
    try {
      const expected = names.map(() => 1)
      expect(renders).toEqual(expected)
      form.setFieldValue('unobserved', 1)
      await nextTick()
      expect(notified).not.toHaveBeenCalled()
      expect(renders).toEqual(expected)

      form.setFieldValue('field96', 1)
      await nextTick()
      expected[96] += 1
      expect(notified).toHaveBeenCalledTimes(1)
      expect(renders).toEqual(expected)
      expect(wrapper.get('#field96').text()).toBe('1')

      notified.mockClear()
      form.resetValues({ ...initial, field0: 2, field96: 1, field191: 3 })
      await nextTick()
      expected[0] += 1
      expected[191] += 1
      expect(notified).toHaveBeenCalledTimes(2)
      expect(renders).toEqual(expected)
      expect(wrapper.get('#field0').text()).toBe('2')
      expect(wrapper.get('#field191').text()).toBe('3')

      notified.mockClear()
      expect(await form.validateField('field96')).toBe(false)
      await nextTick()
      expected[96] += 1
      expect(notified).toHaveBeenCalledTimes(1)
      expect(renders).toEqual(expected)
      expect(wrapper.text()).toContain('minimum is two')
    } finally {
      wrapper.unmount()
    }
  })

  test('batches rapid nested field writes for field and whole-form consumers', async () => {
    const form = useForm({ initialValues: { row: { qty: 0, title: 'draft' } } })
    const renderQty = jest.fn((value: number) => h('output', { id: 'qty' }, String(value)))
    const renderSummary = jest.fn((value: number) => h('output', { id: 'total' }, String(value)))
    const renderTitle = jest.fn((value: string) => h('span', value))
    let setQty!: (value: number) => void
    const Quantity = defineComponent(() => {
      const { model, onChange } = useField<number>(['row', 'qty'])
      setQty = onChange
      return () => renderQty(model.value)
    })
    const Title = defineComponent(() => {
      const title = useFieldValue<string>(['row', 'title'])
      return () => renderTitle(title.value)
    })
    const Summary = defineComponent(() => {
      const values = useFormValues()
      return () => renderSummary(values.value.row.qty)
    })
    const wrapper = mount(Form, {
      props: { formInstance: form },
      slots: { default: () => [h(Quantity), h(Title), h(Summary)] },
    })
    try {
      const batchSize = 250
      for (const start of [0, batchSize]) {
        const end = start + batchSize
        for (let value = start + 1; value <= end; value += 1) {
          setQty(value)
        }
        expect(form.getFieldValue(['row', 'qty'])).toBe(end)
        expect(wrapper.get('#qty').text()).toBe(String(start))
        expect(wrapper.get('#total').text()).toBe(String(start))
        await nextTick()
        expect(wrapper.get('#qty').text()).toBe(String(end))
        expect(wrapper.get('#total').text()).toBe(String(end))
      }
      expect(renderQty.mock.calls).toEqual([[0], [250], [500]])
      expect(renderSummary.mock.calls).toEqual([[0], [250], [500]])
      expect(renderTitle.mock.calls).toEqual([['draft']])
    } finally {
      wrapper.unmount()
    }
  })

  test('releases FormItem subscriptions on unmount and standalone readers on scope stop', async () => {
    const { form, notified, subscriptions } = observeForm({ title: '' })
    const scope = effectScope()
    const title = scope.run(() => useFieldValue<string>('title', { formInstance: form }))!
    const standaloneCount = subscriptions.size
    try {
      const wrapper = mount(FormItem, {
        props: { formInstance: form, name: 'title', rules: [{ required: true }] },
        slots: { default: ({ value }: { value: string }) => h('output', value) },
      })
      try {
        expect(subscriptions.size).toBeGreaterThan(standaloneCount)
        expect(await form.validateField('title')).toBe(false)
        expect(form.getFieldMessage('title')?.error).toHaveLength(1)
        form.setFieldValue('title', 'mounted')
        await nextTick()
        expect(wrapper.get('output').text()).toBe('mounted')
        expect(title.value).toBe('mounted')
      } finally {
        wrapper.unmount()
      }
      expect(subscriptions.size).toBe(standaloneCount)
      expect(form.getFieldMessage('title')).toBeUndefined()
      notified.mockClear()
      form.setFieldValue('title', '')
      expect(await form.validateField('title')).toBe(true)
      expect(notified).toHaveBeenCalledTimes(1)
      expect(title.value).toBe('')
    } finally {
      scope.stop()
    }
    expect(subscriptions.size).toBe(0)
    notified.mockClear()
    form.setFieldValue('title', 'disposed')
    expect(form.getFieldValue('title')).toBe('disposed')
    expect(notified).not.toHaveBeenCalled()
    expect(title.value).toBe('')
  })
})
