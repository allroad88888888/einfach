# @einfach/react-form

## 0.4.1

### Patch Changes

- Updated dependencies
  - @einfach/core@0.4.1
  - @einfach/react@0.4.1
  - @einfach/react-utils@0.4.1
  - @einfach/utils@0.4.1

## 0.4.0

### Minor Changes

- 版本线统一：七个包自本版起同步版本号（changeset `fixed` 组）。本包自身无功能变更。

- Updated dependencies
  - @einfach/core@0.4.0

## 0.3.26

### Patch Changes

- Updated dependencies [8e46430]
  - @einfach/core@0.2.19
  - @einfach/react@0.3.26
  - @einfach/react-utils@0.3.26
  - @einfach/utils@0.2.18

## 0.3.25

### Patch Changes

- 341f8a7: Improve npm search discoverability: English descriptions and add einfach keyword
- Updated dependencies [341f8a7]
  - @einfach/core@0.2.18
  - @einfach/utils@0.2.17
  - @einfach/react@0.3.25
  - @einfach/react-utils@0.3.25

## 0.3.24

### Patch Changes

- Updated dependencies
  - @einfach/core@0.2.17
  - @einfach/react@0.3.24
  - @einfach/react-utils@0.3.24
  - @einfach/utils@0.2.16

## 0.3.23

### Patch Changes

- 修复已发布包中的依赖声明：npm 上的版本曾错误地包含 `workspace:*`，导致使用 pnpm 安装 `@einfach/react` 的消费者（例如依赖它的 `@deepfos/tree-help`）报错 `ERR_PNPM_WORKSPACE_PKG_NOT_FOUND`。请始终使用 `pnpm publish` 或 `changeset publish`（在 monorepo 根目录）发布，以便将 workspace 依赖解析为 `@einfach/core` 的实际 semver。
- Updated dependencies
  - @einfach/react@0.3.23
  - @einfach/react-utils@0.3.23

## 0.3.22

### Patch Changes

- Updated dependencies
  - @einfach/react@0.3.22
  - @einfach/react-utils@0.3.22

## 0.3.21

### Patch Changes

- Updated dependencies
  - @einfach/core@0.2.16
  - @einfach/react@0.3.21
  - @einfach/react-utils@0.3.21
  - @einfach/utils@0.2.15

## 0.3.20

### Patch Changes

- Updated dependencies
  - @einfach/core@0.2.15
  - @einfach/react@0.3.20
  - @einfach/react-utils@0.3.20
  - @einfach/utils@0.2.14

## 0.3.19

### Patch Changes

- Updated dependencies
  - @einfach/core@0.2.15
  - @einfach/react@0.3.19
  - @einfach/react-utils@0.3.19
  - @einfach/utils@0.2.14

## 0.3.18

### Patch Changes

- Updated dependencies
  - @einfach/utils@0.2.13
  - @einfach/react-utils@0.3.18
  - @einfach/react@0.3.18

## 0.3.17

### Patch Changes

- Updated dependencies
  - @einfach/utils@0.2.12
  - @einfach/core@0.2.14
  - @einfach/react-utils@0.3.17
  - @einfach/react@0.3.17

## 0.3.16

### Patch Changes

- feat:form新增values 变为受控form
  - @einfach/react@0.3.16
  - @einfach/react-utils@0.3.16

## 0.3.15

### Patch Changes

- Updated dependencies
  - @einfach/core@0.2.13
  - @einfach/react@0.3.15
  - @einfach/react-utils@0.3.15
  - @einfach/utils@0.2.11

## 0.3.14

### Patch Changes

- Updated dependencies
  - @einfach/core@0.2.12
  - @einfach/react@0.3.14
  - @einfach/react-utils@0.3.14
  - @einfach/utils@0.2.10

## 0.3.13

### Patch Changes

- Updated dependencies
  - @einfach/core@0.2.11
  - @einfach/react@0.3.13
  - @einfach/react-utils@0.3.13
  - @einfach/utils@0.2.9

## 0.2.12

### Patch Changes

- Updated dependencies
  - @einfach/core@0.2.10
  - @einfach/react@0.3.12
  - @einfach/react-utils@0.2.10
  - @einfach/utils@0.2.8

## 0.2.11

### Patch Changes

- Updated dependencies
  - @einfach/core@0.2.9
  - @einfach/react@0.3.11
  - @einfach/react-utils@0.2.9
  - @einfach/utils@0.2.7

## 0.2.10

### Patch Changes

- Updated dependencies
  - @einfach/core@0.2.8
  - @einfach/react@0.3.10
  - @einfach/react-utils@0.2.8
  - @einfach/utils@0.2.6

## 0.2.9

### Patch Changes

- 类型更换
- Updated dependencies
  - @einfach/core@0.2.7
  - @einfach/react@0.3.9
  - @einfach/react-utils@0.2.7
  - @einfach/utils@0.2.5

## 0.2.7

### Patch Changes

- formItem添加基础的classnmae style支持

## 0.2.6

### Patch Changes

- Updated dependencies
  - @einfach/core@0.2.6
  - @einfach/react@0.3.8
  - @einfach/react-utils@0.2.6
  - @einfach/utils@0.2.4

## 0.2.5

### Patch Changes

- Updated dependencies
  - @einfach/core@0.2.5
  - @einfach/react@0.3.7
  - @einfach/react-utils@0.2.5
  - @einfach/utils@0.2.3

## 0.2.4

### Patch Changes

- Updated dependencies
  - @einfach/core@0.2.4
  - @einfach/react@0.3.4
  - @einfach/react-utils@0.2.4
  - @einfach/utils@0.2.2

## 0.2.3

### Patch Changes

- Updated dependencies
  - @einfach/core@0.2.3
  - @einfach/react@0.3.3
  - @einfach/react-utils@0.2.3
  - @einfach/utils@0.2.1

## 0.2.2

### Patch Changes

- Updated dependencies
  - @einfach/react@0.3.2
  - @einfach/react-utils@0.2.2

## 0.2.1

### Patch Changes

- Updated dependencies
  - @einfach/react@0.3.1
  - @einfach/react-utils@0.2.1
