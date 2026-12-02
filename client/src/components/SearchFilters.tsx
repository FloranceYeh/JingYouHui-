import type { ReactNode } from "react";
import { M3eExpansionPanel } from "@m3e/react/expansion-panel";
import { t } from "../i18n";
import { Icon } from "./ui";

export function SearchFilters({
  activeCount,
  children,
}: {
  activeCount: number;
  children: ReactNode;
}) {
  return (
    <M3eExpansionPanel>
      <span slot="header" className="flex items-center gap-2">
        <Icon name="filter_list" />
        {activeCount
          ? t("Discover.activeFilters", { count: activeCount })
          : t("Discover.filters")}
      </span>
      <div className="grid items-start gap-4 pt-3 sm:grid-cols-2">
        {children}
      </div>
    </M3eExpansionPanel>
  );
}
