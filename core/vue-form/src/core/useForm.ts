import type { AtomEntity } from '@einfach/core'
import { atom } from '@einfach/core'
import type { Obj } from '@einfach/utils'
import { easyGet, easySetIn, exprPath } from '@einfach/utils'
import { createFormDataHelpContext as defaultCreateDataHelpContext } from './context'
import type { CreateDataHelpAtoms, FieldInfo, FormInstance, Message, NamePath, Rule } from './type'
import { buildEventRulesMapping, namePathToStr, validatorItem } from './validator'

export interface FormProps<T extends Obj> {
  initialValues?: any
  onValuesChange?: (changedValues: any, allValues: T) => void
  createFormDataHelpContext?: (
    ...param: Parameters<CreateDataHelpAtoms>
  ) => Partial<ReturnType<CreateDataHelpAtoms>>
}

function isRelatedPath(a: (string | number)[], b: (string | number)[]) {
  if (a.length === 0 || b.length === 0) {
    return true
  }
  const minLen = Math.min(a.length, b.length)
  for (let i = 0; i < minLen; i += 1) {
    if (String(a[i]) !== String(b[i])) {
      return false
    }
  }
  return a.length !== b.length || String(a[a.length - 1]) === 'length' || String(b[b.length - 1]) === 'length'
}

function mergeFieldRegistrations(regs: Map<symbol, FieldInfo>): FieldInfo {
  const mergedRules: Rule[] = []
  const seenRules = new Set<Rule>()
  let latestLabel: string | undefined

  regs.forEach((info) => {
    if (info.label !== undefined) {
      latestLabel = info.label
    }
    info.rules?.forEach((rule) => {
      if (!seenRules.has(rule)) {
        seenRules.add(rule)
        mergedRules.push(rule)
      }
    })
  })

  return { label: latestLabel, rules: mergedRules }
}

export function useForm<Values extends Obj>(props: FormProps<Values> = {}): FormInstance {
  const { initialValues, onValuesChange: propOnValueChange, createFormDataHelpContext } = props

  const dataHelpContext = {
    ...defaultCreateDataHelpContext(),
    ...(createFormDataHelpContext ? createFormDataHelpContext() : {}),
  }

  const {
    _store,
    _valuesAtom,
    _messageMappingAtom,
    _fieldOptionMappingAtom,
    _fieldAtomMap,
    _fieldMessageAtomMap,
  } = dataHelpContext
  const { getter, setter } = _store

  const validationSeq = new Map<string, number>()
  const valueSeq = new Map<string, number>()
  const fieldRegistrations = new Map<string, Map<symbol, FieldInfo>>()

  if (initialValues) {
    setter(_valuesAtom, initialValues)
  }

  const _getFieldAtom = <Value>(name: NamePath): AtomEntity<Value> => {
    const key = namePathToStr(name)
    const existing = _fieldAtomMap.get(key)
    if (existing) {
      existing.refCount += 1
      return existing.atom as AtomEntity<Value>
    }
    const fieldAtom = atom<Value>(easyGet(getter(_valuesAtom), name) as Value)
    _fieldAtomMap.set(key, { name, atom: fieldAtom, refCount: 1 })
    return fieldAtom
  }

  const _releaseFieldAtom = (key: string) => {
    const existing = _fieldAtomMap.get(key)
    if (!existing) {
      return
    }
    existing.refCount -= 1
    if (existing.refCount <= 0) {
      _fieldAtomMap.delete(key)
    }
  }

  const _getFieldMessageAtom = (name: NamePath): AtomEntity<Message | undefined> => {
    const key = namePathToStr(name)
    const existing = _fieldMessageAtomMap.get(key)
    if (existing) {
      existing.refCount += 1
      return existing.atom
    }
    const msgAtom = atom<Message | undefined>(getter(_messageMappingAtom).get(key))
    _fieldMessageAtomMap.set(key, { atom: msgAtom, refCount: 1 })
    return msgAtom
  }

  const _releaseFieldMessageAtom = (key: string) => {
    const existing = _fieldMessageAtomMap.get(key)
    if (!existing) {
      return
    }
    existing.refCount -= 1
    if (existing.refCount <= 0) {
      _fieldMessageAtomMap.delete(key)
    }
  }

  const setMessageByKey = (key: string, message: Message | undefined) => {
    const messageMap = new Map(getter(_messageMappingAtom))
    if (message === undefined) {
      messageMap.delete(key)
    } else {
      messageMap.set(key, message)
    }
    setter(_messageMappingAtom, messageMap)

    const msgEntry = _fieldMessageAtomMap.get(key)
    if (msgEntry) {
      setter(msgEntry.atom, message)
    }
  }

  const _registerField = (key: string, token: symbol, info: FieldInfo) => {
    let regs = fieldRegistrations.get(key)
    if (!regs) {
      regs = new Map()
      fieldRegistrations.set(key, regs)
    }
    regs.set(token, info)

    const rulesMapping = new Map(getter(_fieldOptionMappingAtom))
    rulesMapping.set(key, mergeFieldRegistrations(regs))
    setter(_fieldOptionMappingAtom, rulesMapping)
  }

  const _unregisterField = (key: string, token: symbol) => {
    const regs = fieldRegistrations.get(key)
    if (!regs) {
      return
    }
    regs.delete(token)
    validationSeq.set(key, (validationSeq.get(key) ?? 0) + 1)

    if (regs.size > 0) {
      const rulesMapping = new Map(getter(_fieldOptionMappingAtom))
      rulesMapping.set(key, mergeFieldRegistrations(regs))
      setter(_fieldOptionMappingAtom, rulesMapping)
      return
    }

    fieldRegistrations.delete(key)
    const rulesMapping = new Map(getter(_fieldOptionMappingAtom))
    rulesMapping.delete(key)
    setter(_fieldOptionMappingAtom, rulesMapping)

    if (getter(_messageMappingAtom).has(key) || _fieldMessageAtomMap.has(key)) {
      setMessageByKey(key, undefined)
    }
  }

  const getFieldValue = <T>(name: NamePath) => easyGet(getter(_valuesAtom), name) as T

  const getFieldMessage = (name: NamePath) => getter(_messageMappingAtom).get(namePathToStr(name))

  const validateField = async (name: NamePath, eventName?: string) => {
    const key = namePathToStr(name)
    const fieldOption = getter(_fieldOptionMappingAtom).get(key)
    if (!fieldOption) {
      return true
    }

    const seq = (validationSeq.get(key) ?? 0) + 1
    validationSeq.set(key, seq)
    const startValSeq = valueSeq.get(key) ?? 0

    const { rules = [], label } = fieldOption
    const tempMethods = buildEventRulesMapping(rules)
    const val = getFieldValue(name)

    const warnList: string[] = []
    const errorList: string[] = []
    const seenRules = new Set<Rule>()

    for (const [triggerKey, tRules] of tempMethods) {
      if (eventName && triggerKey !== eventName) {
        continue
      }
      try {
        for (const rule of tRules) {
          if (!eventName && seenRules.has(rule)) {
            continue
          }
          seenRules.add(rule)
          const res = await validatorItem(val, {
            rule,
            label,
            values: getter(_valuesAtom),
            store: _store,
          })
          if (typeof res === 'string') {
            warnList.push(res)
          }
        }
      } catch (error) {
        if (typeof error === 'string') {
          errorList.push(error)
        } else {
          throw error
        }
      }
    }

    const isStale =
      validationSeq.get(key) !== seq ||
      (valueSeq.get(key) ?? 0) !== startValSeq ||
      !getter(_fieldOptionMappingAtom).has(key)

    if (isStale) {
      const currentMsg = getter(_messageMappingAtom).get(key)
      return !currentMsg?.error?.length
    }

    setMessageByKey(key, {
      error: errorList.length === 0 ? undefined : errorList,
      warn: warnList.length === 0 ? undefined : warnList,
    })

    return errorList.length === 0
  }

  const validateFields = async () => {
    const keyList = Array.from(getter(_fieldOptionMappingAtom).keys())
    const results = await Promise.all(
      keyList.map((key) => validateField(JSON.parse(key as string) as (string | number)[])),
    )
    return results.every(Boolean)
  }

  const setFieldValue = <T>(name: NamePath, value: T) => {
    const targetKey = namePathToStr(name)
    valueSeq.set(targetKey, (valueSeq.get(targetKey) ?? 0) + 1)

    const values = getter(_valuesAtom) as Values
    const res = easySetIn(values, name, value)
    setter(_valuesAtom, res)

    // 从最新 _valuesAtom 同步字段 atom，确保同步 watch 二次写入时不会回退为旧值
    const latestValues = getter(_valuesAtom)
    const targetSegments = typeof name === 'number' ? [name] : exprPath(name)

    _fieldAtomMap.forEach((entry, entryKey) => {
      if (entryKey === targetKey) {
        setter(entry.atom, easyGet(latestValues, entry.name))
        return
      }
      const entrySegments = typeof entry.name === 'number' ? [entry.name] : exprPath(entry.name)
      if (isRelatedPath(targetSegments, entrySegments)) {
        setter(entry.atom, easyGet(latestValues, entry.name))
      }
    })

    propOnValueChange?.({ name, value }, res)
  }

  const resetValues = (values: any) => {
    valueSeq.clear()
    setter(_valuesAtom, values)
    const latestValues = getter(_valuesAtom)
    _fieldAtomMap.forEach((entry) => {
      setter(entry.atom, easyGet(latestValues, entry.name))
    })
    propOnValueChange?.(values, values)
  }

  const getFieldsValue = (nameList: true | NamePath[]) => {
    const values = getter(_valuesAtom)
    if (nameList === true) {
      return values
    }
    return nameList.map((path) => easyGet(values, path))
  }

  return {
    ...dataHelpContext,
    setFieldValue,
    resetValues,
    getFieldValue,
    getFieldsValue,
    validateField,
    validateFields,
    getFieldMessage,
    _getFieldAtom,
    _releaseFieldAtom,
    _getFieldMessageAtom,
    _releaseFieldMessageAtom,
    _registerField,
    _unregisterField,
  }
}
