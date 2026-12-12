import { XMLParser } from "fast-xml-parser";

export const xmlParser = new XMLParser({
  ignoreAttributes: false,
  removeNSPrefix: true,
  trimValues: true,
  parseTagValue: false,
  parseAttributeValue: false,
});

export type XmlNode = Record<string, unknown>;

export function asArray(value: unknown): unknown[] {
  if (value == null) return [];
  return Array.isArray(value) ? value : [value];
}

export function asNodes(value: unknown): XmlNode[] {
  return asArray(value).filter((item): item is XmlNode => typeof item === "object" && item !== null);
}

export function xmlText(value: unknown): string | undefined {
  if (value == null) return undefined;
  if (typeof value === "string") {
    const trimmed = value.replace(/\s+/g, " ").trim();
    return trimmed.length ? trimmed : undefined;
  }
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (Array.isArray(value)) {
    for (const item of value) {
      const result = xmlText(item);
      if (result) return result;
    }
    return undefined;
  }
  if (typeof value === "object") {
    const node = value as XmlNode;
    if (node["#text"] != null) return xmlText(node["#text"]);
    if (node.value != null) return xmlText(node.value);
  }
  return undefined;
}

export function xmlTexts(value: unknown): string[] {
  return asArray(value)
    .map((item) => xmlText(item))
    .filter((item): item is string => Boolean(item));
}

export function dig(node: unknown, path: string[]): unknown {
  let current: unknown = node;
  for (const key of path) {
    if (current == null || typeof current !== "object") return undefined;
    current = (current as XmlNode)[key];
  }
  return current;
}

export function attr(node: unknown, name: string): string | undefined {
  if (!node || typeof node !== "object") return undefined;
  const value = (node as XmlNode)[`@_${name}`];
  return typeof value === "string" ? value : undefined;
}
