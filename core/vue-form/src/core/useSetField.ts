import type { MaybeRefOrGetter } from 'vue'
import { toRaw, toValue } from 'vue'
import { injectFormRef } from './context'
import type { FormInstance, NamePath } from './type'

export type UseSetFieldOption = {
  formInstance?: MaybeRefOrGetter<FormInstance | undefined>
}

export function useSetField<T>(
  name: MaybeRefOrGetter<NamePath>,
  options: UseSetFieldOption = {},
) {
  const injectedForm = injectFormRef()

  return (param: T) => {
    const explicit = toValue(options.formInstance)
    const targetForm = explicit
      ? toRaw(explicit)
      : injectedForm
        ? toRaw(toValue(injectedForm))
        : undefined
    if (!targetForm) {
      throw new Error(
        'FormInstance not found in context. Please use Form component or provide formInstance.',
      )
    }
    targetForm.setFieldValue(toValue(name), param)
  }
}
