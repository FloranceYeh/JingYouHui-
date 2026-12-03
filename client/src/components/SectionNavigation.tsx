import { useId, useLayoutEffect, useRef, useState } from "react";
import { M3eButton } from "@m3e/react/button";
import { M3eButtonGroup } from "@m3e/react/button-group";
import { M3eMenu, M3eMenuItem, M3eMenuTrigger } from "@m3e/react/menu";
import type { M3eButtonGroupElement } from "@m3e/web/button-group";
import { matchPath, useLinkClickHandler, useLocation } from "react-router-dom";
import { Go, Icon } from "./ui";

type Destination = { to: string; label: string };

function SectionMenuLink({
  item,
  active,
}: {
  item: Destination;
  active: boolean;
}) {
  const follow = useLinkClickHandler<HTMLElement>(item.to);
  return (
    <M3eMenuItem
      href={item.to}
      aria-current={active ? "page" : undefined}
      onClickCapture={(event) => {
        follow(event);
        if (event.defaultPrevented) event.currentTarget.menu?.hide();
      }}
    >
      {item.label}
      {active && <Icon name="check" slot="trailing-icon" />}
    </M3eMenuItem>
  );
}

export function SectionNavigation({
  label,
  items,
}: {
  label: string;
  items: Destination[];
}) {
  const { pathname } = useLocation();
  const current = items.find(({ to }) =>
    matchPath({ path: to, end: false }, pathname),
  );
  const menuId = useId();
  const nav = useRef<HTMLElement>(null);
  const group = useRef<M3eButtonGroupElement>(null);
  const [collapsed, setCollapsed] = useState<boolean | null>(null);

  useLayoutEffect(() => {
    const container = nav.current!;
    const buttons = group.current!;
    const measure = () => {
      setCollapsed(
        buttons.getBoundingClientRect().width > container.clientWidth,
      );
    };
    const observer = new ResizeObserver(measure);
    observer.observe(container);
    observer.observe(buttons);
    return () => observer.disconnect();
  }, []);

  return (
    <nav
      ref={nav}
      className="relative mb-6 flex justify-center overflow-clip py-1"
      aria-label={label}
    >
      <M3eButtonGroup
        ref={group}
        variant="connected"
        inert={collapsed !== false}
        className={`w-max shrink-0 [--button-padding:clamp(0.5rem,10vw-1.5rem,1.5rem)] [--m3e-button-small-leading-space:var(--button-padding)] [--m3e-button-small-trailing-space:var(--button-padding)] ${collapsed !== false ? "invisible" : ""} ${collapsed ? "absolute" : ""}`}
      >
        {items.map(({ to, label }) => {
          const active = to === current?.to;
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
      {collapsed && (
        <>
          <M3eButton variant="tonal">
            <M3eMenuTrigger htmlFor={menuId}>
              <span className="inline-flex items-center gap-1">
                {current?.label ?? label}
                <Icon name="arrow_drop_down" />
              </span>
            </M3eMenuTrigger>
          </M3eButton>
          <M3eMenu id={menuId} aria-label={label}>
            {items.map((item) => (
              <SectionMenuLink
                key={item.to}
                item={item}
                active={item === current}
              />
            ))}
          </M3eMenu>
        </>
      )}
    </nav>
  );
}
