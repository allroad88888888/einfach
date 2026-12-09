# @einfach/vue-form

Atom-based form management and validation for Vue 3 with Einfach.

## Installation

```bash
npm install @einfach/vue-form @einfach/vue
```

## Quick Start

```vue
<script setup lang="ts">
import { Form, FormItem, useForm } from '@einfach/vue-form'

const form = useForm({
  initialValues: { username: '' },
})

async function onSubmit() {
  const valid = await form.validateFields()
  if (valid) {
    console.log(form.getFieldsValue(true))
  }
}
</script>

<template>
  <Form :form-instance="form">
    <FormItem name="username" label="Username" :rules="[{ required: true }]">
      <template #default="{ value, onChange }">
        <input :value="value" @input="(e) => onChange((e.target as HTMLInputElement).value)" />
      </template>
    </FormItem>
    <button @click="onSubmit">Submit</button>
  </Form>
</template>
```

## API

- `useForm(props?)`
- `useField(name, options?)` — returns `{ value, onChange, model }` (`model` supports `v-model`)
- `useFieldValue(name, options?)`
- `useSetField(name, options?)`
- `useFormValues(formInstance?)`
- `useValidator(name, options)`
- `Form` / `FormItem`
