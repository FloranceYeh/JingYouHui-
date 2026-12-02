import { M3eButtonGroup } from "@m3e/react/button-group";
import { matchPath, useLocation } from "react-router-dom";
import { Go } from "./ui";

export function SectionNavigation({
  label,
  items,
}: {
  label: string;
  items: { to: string; label: string }[];
}) {
  const { pathname } = useLocation();

  return (
    <nav
      className="-mx-1 mb-6 flex overflow-x-auto overscroll-none p-1"
      aria-label={label}
    >
      <M3eButtonGroup
        variant="connected"
        className="mx-auto w-max shrink-0 [--button-padding:clamp(0.5rem,10vw-1.5rem,1.5rem)] [--m3e-button-small-leading-space:var(--button-padding)] [--m3e-button-small-trailing-space:var(--button-padding)]"
      >
        {items.map(({ to, label }) => {
          const active = !!matchPath(to, pathname);
          return (
            <Go
              key={to}
              to={to}
              variant={active ? "filled" : "tonal"}
              aria-current={active ? "page" : undefined}
            >
              {label}
            </Go>
          );
        })}
      </M3eButtonGroup>
    </nav>
  );
}
