const has = (text: string, names: [RegExp, string][], other: string) => names.find(([pattern]) => pattern.test(text))?.[1] ?? other;
/** "Chrome on Windows", from what the browser says about itself. */
export function deviceName(agent: string | null) {
  const text = agent ?? '';
  const browser = has(text, [[/Edg/, 'Edge'], [/OPR|Opera/, 'Opera'], [/SamsungBrowser/, 'Samsung Internet'], [/Firefox|FxiOS/, 'Firefox'], [/Chrome|CriOS/, 'Chrome'], [/Safari/, 'Safari']], 'A browser');
  const system = has(text, [[/iPhone/, 'iPhone'], [/iPad/, 'iPad'], [/Android/, 'Android'], [/Windows/, 'Windows'], [/Mac OS X|Macintosh/, 'Mac'], [/CrOS/, 'Chromebook'], [/Linux/, 'Linux']], '');
  return system ? `${browser} on ${system}` : browser;
}
