import { exprPath } from '@einfach/utils'
import type { NamePath } from '../type'

/**
 * 将字符串或数组形式的 NamePath 规范化为稳定的字符串键，保留数字/字符串段类型
 */
export function namePathToStr(namePath: NamePath): string {
  if (typeof namePath === 'number') {
    return JSON.stringify([namePath])
  }
  return JSON.stringify(exprPath(namePath))
}
