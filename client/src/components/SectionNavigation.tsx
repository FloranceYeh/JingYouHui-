import { M3eActionList, M3eListAction } from "@m3e/react/list";
import { useLinkClickHandler } from "react-router-dom";
import { Icon } from "./ui";

type Destination = { to: string; label: string; icon: string; detail?: string };

function SectionLink({ to, label, icon, detail }: Destination) {
  const follow = useLinkClickHandler<HTMLElement>(to);
  return (
    <M3eListAction href={to} onClickCapture={follow}>
      <Icon name={icon} slot="leading" />
      {label}
      {detail && <span slot="supporting-text">{detail}</span>}
      <Icon name="chevron_right" slot="trailing" />
    </M3eListAction>
  );
}

export function SectionNavigation({
  label,
  items,
}: {
  label: string;
  items: Destination[];
}) {
  return (
    <nav aria-label={label}>
      <M3eActionList variant="segmented">
        {items.map((item) => (
          <SectionLink key={item.to} {...item} />
        ))}
      </M3eActionList>
    </nav>
  );
}
