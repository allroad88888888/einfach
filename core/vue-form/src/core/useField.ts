import type { MaybeRefOrGetter, WritableComputedRef } from 'vue'
import { computed, toRaw, toValue } from 'vue'
import { injectFormRef } from './context'
import type { FormInstance, NamePath } from './type'
import { useFieldValue } from './useFieldValue'
import { useSetField } from './useSetField'

export type UseFieldOption = {
  formInstance?: MaybeRefOrGetter<FormInstance | undefined>
}

export function useField<T>(
  name: MaybeRefOrGetter<NamePath>,
  options: UseFieldOption = {},
) {
  const injectedForm = injectFormRef()
  const formGetter = () => {
    const explicit = toValue(options.formInstance)
    const target = explicit
      ? toRaw(explicit)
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

  const value = useFieldValue<T>(name, { formInstance: formGetter })
  const onChange = useSetField<T>(name, { formInstance: formGetter })

  const model: WritableComputedRef<T> = computed({
    get: (): T => value.value,
    set: (nextValue: T) => {
      onChange(nextValue)
    },
  })

  return {
    value,
    onChange,
    model,
  }
}
