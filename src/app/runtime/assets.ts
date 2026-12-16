export function sharedAsset(
  prefix: string,
  map: Readonly<Record<string, string>>,
  path: string,
): string {
  return map[path] ?? `${prefix}${path.slice(path.lastIndexOf("/") + 1)}`;
}
