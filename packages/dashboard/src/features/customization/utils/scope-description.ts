import type { CustomizationItem } from "@andon/shared-types";
import descriptions from "@/data/scope-descriptions.ja.json";
import { sourceBody } from "./source-fields";

type ScopeTranslation = { source: string; markdown: string };
const translations: Record<string, ScopeTranslation | ScopeTranslation[]> = descriptions;

/** A translation belongs to its exact source, not just a familiar scope name. */
export function japaneseScopeDescription(item: CustomizationItem): string | null {
  if (item.owner !== "core") return null;
  const entry = translations[item.runtimeId ?? ""];
  if (!entry) return null;
  const body = sourceBody(item.content).replaceAll("\r\n", "\n").trim();
  const editions = Array.isArray(entry) ? entry : [entry];
  return editions.find((edition) => edition.source === body)?.markdown ?? null;
}
