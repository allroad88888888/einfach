import type { AtomEntity } from '@einfach/core'
import { selectAtom } from '@einfach/core'
import type { NamePath } from '@einfach/utils'
import { easyEqual, easyGet } from '@einfach/utils'
import type { HookOption } from '@einfach/vue'
import { useAtomValue } from '@einfach/vue'
import type { ShallowRef } from 'vue'

export function selectEasyAtom<Slice, State>(
  atomEntity: AtomEntity<State>,
  selectFn: NamePath,
  equalityFn: (prev: Slice, next: Slice) => boolean = easyEqual,
) {
  return selectAtom(
    atomEntity,
    (prev) => {
      return easyGet(prev, selectFn) as Slice
    },
    equalityFn,
  )
}

export function useEasySelectAtomValue<Slice, State>(
  atomEntity: AtomEntity<State>,
  selectFn: NamePath,
  equalityFn: (prev: Slice, next: Slice) => boolean = easyEqual,
  option: HookOption = {},
): Readonly<ShallowRef<Slice>> {
  const selectAtomEntity = selectEasyAtom<Slice, State>(atomEntity, selectFn, equalityFn)
  return useAtomValue(selectAtomEntity, option) as Readonly<ShallowRef<Slice>>
}
