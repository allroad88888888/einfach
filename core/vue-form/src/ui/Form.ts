import type { PropType } from 'vue'
import { computed, defineComponent, provide, toRaw } from 'vue'
import { FormContextKey } from '../core/context'
import type { FormInstance } from '../core/type'

export const Form = defineComponent({
  name: 'EinfachForm',
  props: {
    formInstance: {
      type: Object as PropType<FormInstance>,
      required: true,
    },
  },
  setup(props, { slots }) {
    const formRef = computed(() => toRaw(props.formInstance))
    provide(FormContextKey, formRef)
    return () => slots.default?.()
  },
})
