import { useAtomValue } from '@einfach/vue'
import type { MaybeRefOrGetter } from 'vue'
import { computed, onScopeDispose, toRaw, toValue, watch, watchEffect } from 'vue'
import { injectFormRef } from './context'
import type { FormInstance, Message, NamePath, Rule } from './type'
import { buildEventRulesMapping } from './validator'
import { namePathToStr } from './validator/namePath'

export type UseRulesOption = {
  formInstance?: MaybeRefOrGetter<FormInstance | undefined>
  rules?: MaybeRefOrGetter<Rule[] | undefined>
  label?: MaybeRefOrGetter<string | undefined>
}

export function useValidator(name: MaybeRefOrGetter<NamePath>, options: UseRulesOption) {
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
  const token = Symbol('validator-field')

  let prevMsgForm: FormInstance | undefined
  let prevMsgKey: string | undefined

  const messageAtom = computed(() => {
    const currentForm = formRef.value
    const currentName = toValue(name)
    const currentKey = namePathToStr(currentName)
    if (
      prevMsgForm &&
      prevMsgKey !== undefined &&
      (prevMsgForm !== currentForm || prevMsgKey !== currentKey)
    ) {
      prevMsgForm._releaseFieldMessageAtom(prevMsgKey)
    }
    prevMsgForm = currentForm
    prevMsgKey = currentKey
    return currentForm._getFieldMessageAtom(currentName)
  })

  onScopeDispose(() => {
    if (prevMsgForm && prevMsgKey !== undefined) {
      prevMsgForm._releaseFieldMessageAtom(prevMsgKey)
      prevMsgForm = undefined
      prevMsgKey = undefined
    }
  })

  const storeRef = computed(() => formRef.value._store)
  const message = useAtomValue<Message | undefined>(messageAtom, { store: storeRef })

  // 仅在 form 或规范化后的路径键变化/卸载时注销，捕获不可变字符串键以避免数组原地修改漏删
  watch(
    () => [formRef.value, namePathToStr(toValue(name))] as const,
    ([currentForm, registeredKey], _prev, onCleanup) => {
      onCleanup(() => {
        currentForm._unregisterField(registeredKey, token)
      })
    },
    { immediate: true, flush: 'sync' },
  )

  watchEffect(
    () => {
      const currentKey = namePathToStr(toValue(name))
      formRef.value._registerField(currentKey, token, {
        label: toValue(options.label),
        rules: toValue(options.rules) ?? [],
      })
    },
    { flush: 'sync' },
  )

  const methods = computed(() => {
    const tempMethods = buildEventRulesMapping(toValue(options.rules) ?? [])
    const func: Record<string, () => Promise<boolean>> = Object.create(null)
    const currentForm = formRef.value
    const currentName = toValue(name)

    tempMethods.forEach((_, eventName) => {
      func[eventName] = () => {
        return currentForm.validateField(currentName, eventName)
      }
    })

    return func
  })

  return { message, methods }
}
