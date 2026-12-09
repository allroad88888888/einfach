import { useAtomValue } from '@einfach/vue'
import type { MaybeRefOrGetter } from 'vue'
import { computed, toRaw, toValue } from 'vue'
import { injectFormRef } from './context'
import type { FormInstance } from './type'

export function useFormValues(formInstance?: MaybeRefOrGetter<FormInstance | undefined>) {
  const injectedForm = injectFormRef()
  const formRef = computed(() => {
    const explicit = toValue(formInstance)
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
  })
  const valuesAtomRef = computed(() => formRef.value._valuesAtom)
  const storeRef = computed(() => formRef.value._store)

  return useAtomValue(valuesAtomRef, { store: storeRef })
}
