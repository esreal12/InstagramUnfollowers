export type ScanningTab = "non_whitelisted" | "whitelisted" | "fans" | "lost" | "gained";

export type AudienceTab = "fans" | "lost" | "gained";

export function isAudienceTab(tab: ScanningTab): tab is AudienceTab {
  return tab === "fans" || tab === "lost" || tab === "gained";
}
