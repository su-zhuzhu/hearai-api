import { format } from 'date-fns';
import { customAlphabet } from 'nanoid';

const generateRandomId = customAlphabet('1234567890qwertyuiopasdfghjklzxcvbnm');

/**
 * 生成随机ID
 * @returns
 */
export function makeId(size: number): string {
  return generateRandomId(size);
}

/**
 * 获取今天日期 （数字 yyyyMMdd）
 * @returns
 */
export function getToday(): number {
  return Number(format(new Date(), 'yyyyMMdd'));
}

/**
 * 数组转MAP
 * @param data
 * @param key
 * @returns
 */
export function getMap<T, K extends keyof T>(data: T[], key: K): Map<T[K], T> {
  return new Map(data.map((item) => [item[key], item]));
}
