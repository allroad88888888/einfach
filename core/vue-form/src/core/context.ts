import type { AtomEntity, Store } from '@einfach/core'
import { atom, createStore } from '@einfach/core'
import type { NamePath } from '@einfach/utils'
import type { InjectionKey, MaybeRefOrGetter } from 'vue'
import { getCurrentInstance, hasInjectionContext, inject, toRaw, toValue } from 'vue'
import type { FieldInfo, FormInstance, Message } from './type'

export const FormContextKey: InjectionKey<MaybeRefOrGetter<FormInstance>> = Symbol('einfach-form')

export function injectFormRef(): MaybeRefOrGetter<FormInstance> | undefined {
  if (!hasInjectionContext() && !getCurrentInstance()) {
    return undefined
  }
  return inject(FormContextKey, undefined)
}

export function useFormContext(): FormInstance | undefined {
  const provided = injectFormRef()
  return provided ? toRaw(toValue(provided)) : undefined
}

export function createFormDataHelpContext() {
  const store: Store = createStore()

  const valuesAtom = atom<any>({})

  const messageMappingAtom = atom(new Map<NamePath, Message>())
  messageMappingAtom.debugLabel = 'messageMappingAtom'

  const fieldOptionMappingAtom = atom(new Map<NamePath, FieldInfo>())

  const fieldAtomMap = new Map<
    string,
    { name: NamePath; atom: AtomEntity<any>; refCount: number }
  >()
  const fieldMessageAtomMap = new Map<
    string,
    { atom: AtomEntity<Message | undefined>; refCount: number }
  >()

  return {
    _store: store,
    _valuesAtom: valuesAtom,
    _messageMappingAtom: messageMappingAtom,
    _fieldOptionMappingAtom: fieldOptionMappingAtom,
    _fieldAtomMap: fieldAtomMap,
    _fieldMessageAtomMap: fieldMessageAtomMap,
  }
}
