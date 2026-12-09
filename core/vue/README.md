# @einfach/vue

Vue 3 bindings for Einfach atomic state management. Re-exports all `@einfach/core` APIs.

## Installation

```bash
npm install @einfach/vue
```

## Quick Start

```vue
<script setup lang="ts">
import { atom, useAtom } from '@einfach/vue'

// Source atom
const countAtom = atom(0)
const [count, setCount] = useAtom(countAtom)
</script>

<template>
  <button @click="setCount((c) => c + 1)">Count: {{ count }}</button>
</template>
```

## Store Boundary (`Provider` / `createEinfachPlugin`)

```ts
import { createApp } from 'vue'
import { createEinfachPlugin, createStore } from '@einfach/vue'
import App from './App.vue'

const store = createStore()
createApp(App).use(createEinfachPlugin(store)).mount('#app')
```

Or component-level via `<Provider :store="store">`.

## Async Derived State (`loadable`)

```ts
import { atom, loadable, useLoadable } from '@einfach/vue'

const userIdAtom = atom('42')
const userAtom = atom(async (getter) => {
  const id = getter(userIdAtom)
  return fetchUser(id)
})
const userViewAtom = loadable(userAtom)

// In setup():
const userView = useLoadable(userViewAtom)
```

## API

- `Provider` / `createEinfachPlugin` / `useStore` / `useStoreContext` / `StoreKey` / `defaultStore`
- `useAtomValue(atom, options?)` — returns `Readonly<ShallowRef<State>>`
- `useSetAtom(atom, options?)` — returns setter function
- `useAtom(atom, options?)` — returns `[valueRef, setValue]`
- `useAtomModel(atom, options?)` — returns `WritableComputedRef<Value>` for `v-model`
- `loadable(asyncAtom)` / `useLoadable(loadableAtom, options?)`
