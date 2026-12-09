import type { MaybeRefOrGetter } from 'vue'
import { toRaw, toValue } from 'vue'
import { useFormContext } from './context'
import type { FormInstance } from './type'

export function useGetFormInstance(
  formInstance?: MaybeRefOrGetter<FormInstance | undefined>,
): FormInstance {
  const explicit = toValue(formInstance)
  if (explicit) {
    return toRaw(explicit)
  }
  const instanceContext = useFormContext()
  if (!instanceContext) {
    throw new Error(
      'FormInstance not found in context. Please use Form component or provide formInstance.',
    )
  }
  return toRaw(instanceContext)
}
