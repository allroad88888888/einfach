import type {
  AtomEntity,
  AtomSetParameters,
  AtomSetResult,
  AtomState,
  WritableAtom,
} from '@einfach/core'
import type { MaybeRefOrGetter, ShallowRef, WritableComputedRef } from 'vue'
import { computed } from 'vue'
import type { HookOption } from './type'
import { useAtomValue } from './useAtomValue'
import { useSetAtom } from './useSetAtom'

/**
 * 读写 atom，返回 [只读 ShallowRef, setter] 元组
 */
export function useAtom<
  AtomType extends WritableAtom<unknown, any, unknown>,
>(
  atom: MaybeRefOrGetter<AtomType>,
  options: HookOption = {},
): readonly [
  Readonly<ShallowRef<AtomState<AtomType>>>,
  (...args: AtomSetParameters<AtomType>) => AtomSetResult<AtomType>,
] {
  const value = useAtomValue<AtomType>(atom, options)
  const setValue = useSetAtom(atom, options)
  return [value, setValue] as const
}

/**
 * 将单参数可写 atom 包装为可用于 v-model 的 WritableComputedRef
 */
export function useAtomModel<Value>(
  atom: MaybeRefOrGetter<AtomEntity<Value>>,
  options: HookOption = {},
): WritableComputedRef<Value> {
  const value = useAtomValue<Value>(atom, options)
  const setValue = useSetAtom(atom, options)

  return computed({
    get: (): Value => value.value,
    set: (nextValue: Value) => {
      setValue(nextValue)
    },
  })
}
