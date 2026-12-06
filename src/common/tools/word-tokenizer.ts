import { RegexpTokenizer } from 'natural';

/**
 * 与 hearai-dict-generator/split_words.js 保持一致的取词规则，
 * 保证接口返回的分词都能在词典中匹配到。
 */
const WORD_PATTERN =
  /(?<![\p{L}\p{N}])[\p{L}][\p{L}\p{N}]*(?:['-][\p{L}\p{N}]+)*(?![\p{L}\p{N}])/gu;

const tokenizer = new RegexpTokenizer({
  pattern: WORD_PATTERN,
  gaps: false,
});

/**
 * 统一弯引号（’‘）为直引号（'）
 */
function normalize(value: string): string {
  return value.replace(/[‘’]/g, "'");
}

/**
 * 与 split_words.js 的 keep 对齐：
 * - 过滤单字符（a、i 除外）
 * - 过滤由多个单字符组成的连字符词
 * - 过滤含数字的词
 */
function keep(token: string): boolean {
  if (
    Array.from(token).length === 1 &&
    !['a', 'i'].includes(token.toLowerCase())
  ) {
    return false;
  }
  if (
    token.includes('-') &&
    token.split('-').filter((part) => Array.from(part).length <= 1).length >= 2
  ) {
    return false;
  }
  return !/\p{N}/u.test(token);
}

/**
 * 语句分词（保留顺序与重复）
 * @param value 语句
 * @returns 分词结果
 */
export function tokenizeWords(value: string): string[] {
  const tokens = tokenizer.tokenize(normalize(value)) ?? [];
  return tokens.filter(keep).map((token) => token.toLowerCase());
}
