import {createResourceCache} from '../resourceCache.js';
const glyphCache=createResourceCache({ttl:import.meta.env?.DEV?1000:300000});
export const clearGlyphCache=()=>glyphCache.clear();
export async function loadGlyph(url){return structuredClone(await glyphCache.get(url,()=>fetchGlyph(url)));}
import { rectanglePath } from './rectanglePath.js';
/** 加载 SVG，读取 viewBox 和有序轮廓；多笔画使用多个 path 元素。 */
async function fetchGlyph(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`素材を読み込めません：${url}（HTTP ${response.status}）`);
  const source = await response.text();
  const doc = new DOMParser().parseFromString(source, 'image/svg+xml');
  if (doc.querySelector('parsererror')) throw new Error(`SVGを解析できません：${url}`);
  const svg = doc.documentElement;
  const viewBox = svg.getAttribute('viewBox');
  if (!viewBox) throw new Error(`${url} にviewBoxがありません。`);
  const classFills = readClassFills(doc);
  // A few Illustrator exports retain a rectangular stroke. Merge its exact
  // outline into the matching compound path so existing morph pairs stay valid.
  for (const rect of svg.querySelectorAll('rect')) {
    const fill = readPathFill(rect, classFills) || '#231815';
    const target = [...svg.querySelectorAll('path')].find(p =>
      (readPathFill(p, classFills) || '#231815') === fill &&
      ['fill-rule','clip-rule','opacity','style'].every(a => (p.getAttribute(a)||'') === (rect.getAttribute(a)||'')));
    if (!target) throw new Error(url + ' の矩形を同じ塗りの輪郭にまとめられません。');
    try {
      target.setAttribute('d', target.getAttribute('d') + ' ' + rectanglePath(Object.fromEntries([...rect.attributes].map(a => [a.name,a.value]))));
    } catch (error) { throw new Error(url + '：' + error.message); }
    rect.remove();
  }
  if (svg.querySelector('[transform]')) throw new Error(`${url} にtransformがあります。Illustratorでアピアランス・変換を分割してから書き出してください。`);
  if (svg.querySelector('mask, clipPath, filter, use, image')) throw new Error(`${url} に未対応の構造（mask・clipPath・filter・use・image）があります。輪郭のみで書き出してください。`);
  const paths = [...svg.querySelectorAll('path')];
  if (!paths.length) throw new Error(`${url} にpathがありません。字形を輪郭パスに変換してください。`);
  const shapes = paths.map((path, index) => {
    const d = path.getAttribute('d');
    if (!d?.trim()) throw new Error(`${url} の${index + 1}番目のpathにdデータがありません。`);
    return {
      d,
      fill: readPathFill(path, classFills) || '#231815',
      fillRule: path.getAttribute('fill-rule') || path.style.fillRule || '',
      clipRule: path.getAttribute('clip-rule') || path.style.clipRule || '',
      opacity: path.getAttribute('opacity') || path.style.opacity || '',
    };
  });
  const [x, y, width, height] = viewBox.trim().split(/[ ,]+/).map(Number);
  if (![x, y, width, height].every(Number.isFinite) || width <= 0 || height <= 0) {
    throw new Error(`${url} のviewBoxが不正です：${viewBox}`);
  }
  return { url, viewBox, shapes };
}

// 读取 SVG <style> 中简单的 class 填充规则（例如 Illustrator 导出的 .cls-1）。
function readClassFills(doc) {
  const result = new Map();
  const css = [...doc.querySelectorAll('style')].map((node) => node.textContent || '').join('\n');
  for (const [, selectorText, declarations] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const fill = declarations.match(/(?:^|;)\s*fill\s*:\s*([^;]+)\s*;?/i)?.[1]?.trim();
    if (!fill) continue;
    for (const selector of selectorText.split(',')) {
      const className = selector.trim().match(/^\.([\w-]+)$/)?.[1];
      if (className) result.set(className, fill);
    }
  }
  return result;
}

function readPathFill(path, classFills) {
  const inlineFill = path.getAttribute('fill') || path.style.fill;
  if (inlineFill) return inlineFill;
  for (const className of path.classList) {
    if (classFills.has(className)) return classFills.get(className);
  }
  return path.parentElement?.closest('[fill]')?.getAttribute('fill') || '';
}
