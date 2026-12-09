import type { Store } from '@einfach/core'
import type { MaybeRefOrGetter } from 'vue'

export interface HookOption {
  store?: MaybeRefOrGetter<Store | undefined>
}
