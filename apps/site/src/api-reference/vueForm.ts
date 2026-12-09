import type { ApiPackage } from './types'

export const vueFormApiPackage: ApiPackage = {
  id: 'vue-form',
  label: 'Vue Form',
  packageName: '@einfach/vue-form',
  summary: '基于 atom 与独立 store 的 Vue 3 表单状态管理与字段校验。',
  sections: [
    {
      title: '表单实例与组件',
      navLabel: '表单组件',
      description: 'useForm 创建表单实例，Form 通过 provide 注入实例，FormItem 通过作用域插槽绑定字段。',
      entries: [
        {
          name: 'useForm',
          role: '创建表单实例',
          description: '初始化表单内部 store、valuesAtom、规则映射与校验方法。',
          code: 'const form = useForm({ initialValues: { username: "" } })',
        },
        {
          name: 'Form',
          role: '表单上下文组件',
          description: '向子树提供 formInstance。',
          code: '<Form :form-instance="form">...</Form>',
        },
        {
          name: 'FormItem',
          role: '字段项组件',
          description: '绑定字段读写与校验规则，通过默认作用域插槽传出 { value, onChange, model, methods }。',
          code: '<FormItem name="username" label="用户名" :rules="[{ required: true }]"><template #default="{ value, onChange }">...</template></FormItem>',
        },
      ],
    },
    {
      title: '字段 Composables',
      navLabel: '字段读写',
      description: '直接在 setup 中订阅或修改单个字段或全量表单值。',
      entries: [
        {
          name: 'useField',
          role: '字段读写',
          description: '返回 { value, onChange, model }，支持回调与 v-model。',
          code: 'const { model } = useField("username")',
        },
        {
          name: 'useFieldValue',
          role: '只读字段',
          description: '基于 selectAtom 精确订阅单个字段值。',
          code: 'const username = useFieldValue("username")',
        },
        {
          name: 'useSetField',
          role: '写入字段',
          description: '返回修改指定字段的函数。',
          code: 'const setUsername = useSetField("username")',
        },
        {
          name: 'useFormValues',
          role: '订阅全量值',
          description: '订阅整个表单的 valuesAtom。',
          code: 'const values = useFormValues(form)',
        },
        {
          name: 'useValidator',
          role: '字段校验',
          description: '注册校验规则并在组件销毁时自动清理，返回 { message, methods }。',
          code: 'const { message, methods } = useValidator("username", { rules: [{ required: true }] })',
        },
      ],
    },
  ],
}
