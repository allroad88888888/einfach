import { useAtomValue } from '@einfach/vue'
import type { MaybeRefOrGetter, ShallowRef } from 'vue'
import { computed, onScopeDispose, toRaw, toValue } from 'vue'
import { injectFormRef } from './context'
import type { FormInstance, NamePath } from './type'
import { namePathToStr } from './validator/namePath'

export type UseFieldValueOption = {
  formInstance?: MaybeRefOrGetter<FormInstance | undefined>
}

export function useFieldValue<T>(
  name: MaybeRefOrGetter<NamePath>,
  options: UseFieldValueOption = {},
): Readonly<ShallowRef<T>> {
  const injectedForm = injectFormRef()
  const formRef = computed(() => {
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
  })

  let prevForm: FormInstance | undefined
  let prevKey: string | undefined

  const fieldAtom = computed(() => {
    const currentForm = formRef.value
    const currentName = toValue(name)
    const currentKey = namePathToStr(currentName)
    if (prevForm && prevKey !== undefined && (prevForm !== currentForm || prevKey !== currentKey)) {
      prevForm._releaseFieldAtom(prevKey)
    }
    prevForm = currentForm
    prevKey = currentKey
    return currentForm._getFieldAtom<T>(currentName)
  })

  onScopeDispose(() => {
    if (prevForm && prevKey !== undefined) {
      prevForm._releaseFieldAtom(prevKey)
      prevForm = undefined
      prevKey = undefined
    }
  })

  const storeRef = computed(() => formRef.value._store)

  return useAtomValue(fieldAtom, { store: storeRef })
}
