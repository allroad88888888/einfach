import type { PropType, WritableComputedRef } from 'vue'
import { computed, defineComponent, h, toRaw, toValue } from 'vue'
import { injectFormRef } from '../core/context'
import type { FormInstance, NamePath, Rule } from '../core/type'
import { useField } from '../core/useField'
import { useValidator } from '../core/useValidator'

export const FormItem = defineComponent({
  name: 'EinfachFormItem',
  props: {
    name: {
      type: [String, Number, Array] as PropType<NamePath>,
      required: true,
    },
    label: {
      type: String,
      default: undefined,
    },
    noStyle: {
      type: Boolean,
      default: false,
    },
    rules: {
      type: Array as PropType<Rule[]>,
      default: undefined,
    },
    dataTestid: {
      type: String,
      default: undefined,
    },
    formInstance: {
      type: Object as PropType<FormInstance>,
      default: undefined,
    },
  },
  setup(props, { slots, attrs }) {
    const injectedForm = injectFormRef()
    const formGetter = () => {
      const target = props.formInstance
        ? toRaw(props.formInstance)
        : injectedForm
          ? toRaw(toValue(injectedForm))
          : undefined
      if (!target) {
        throw new Error(
          'FormInstance not found in context. Please use Form component or provide formInstance.',
        )
      }
      return target
    }
    const nameGetter = () => props.name

    const { value, onChange } = useField(nameGetter, {
      formInstance: formGetter,
    })

    const { message, methods } = useValidator(nameGetter, {
      rules: () => props.rules,
      label: () => props.label,
      formInstance: formGetter,
    })

    const handleChange = (val: unknown) => {
      onChange(val)
      void methods.value?.onChange?.().catch(() => {})
    }

    const model: WritableComputedRef<unknown> = computed({
      get: () => value.value,
      set: (val: unknown) => {
        handleChange(val)
      },
    })

    return () => {
      const children = slots.default?.({
        value: value.value,
        onChange: handleChange,
        model,
        methods: methods.value,
      })

      if (props.noStyle) {
        return children
      }

      const errorList = message.value?.error
      const warnList = message.value?.warn

      return h(
        'div',
        {
          ...attrs,
          'data-testid': props.dataTestid,
        },
        [
          props.label
            ? slots.label
              ? slots.label({ label: props.label })
              : h('label', props.label)
            : null,
          children,
          errorList
            ? slots.error
              ? slots.error({ errors: errorList })
              : h(
                  'div',
                  {
                    'data-testid': props.dataTestid ? `${props.dataTestid}-error` : undefined,
                  },
                  errorList.join('-'),
                )
            : null,
          warnList
            ? slots.warn
              ? slots.warn({ warns: warnList })
              : h(
                  'div',
                  {
                    'data-testid': props.dataTestid ? `${props.dataTestid}-warn` : undefined,
                  },
                  warnList.join('-'),
                )
            : null,
        ],
      )
    }
  },
})
