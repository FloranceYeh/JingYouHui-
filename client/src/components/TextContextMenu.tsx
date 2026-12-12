import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { M3eButton } from "@m3e/react/button";
import { M3eButtonGroup } from "@m3e/react/button-group";
import { M3eSnackbar } from "@m3e/web/snackbar";
import { t } from "../i18n";
import { useClipboardAccess } from "../lib/store";
import { invoke, isTauri } from "@tauri-apps/api/core";

type Field = HTMLInputElement | HTMLTextAreaElement;
type TextTarget = {
  field?: Field;
  block: HTMLElement;
  text: string;
  rect: DOMRect;
};
type Menu = { target: TextTarget; anchor: DOMRect; keyboard?: boolean };
const selectable = ".card-title, .selectable-text";

function textField(element: EventTarget | null): Field | undefined {
  if (
    element instanceof HTMLTextAreaElement ||
    (element instanceof HTMLInputElement &&
      /^(text|password|search|tel|url|email|number)$/.test(element.type))
  ) {
    if (!element.disabled) return element;
  }
}

function targetFor(element: EventTarget | null): TextTarget | undefined {
  const field = textField(element);
  if (field) {
    const start = field.selectionStart;
    const text =
      field.type === "password"
        ? ""
        : start === null
          ? (window.getSelection()?.toString() ?? "")
          : field.value.slice(start, field.selectionEnd ?? start);
    return { field, block: field, text, rect: field.getBoundingClientRect() };
  }
  const selection = window.getSelection();
  if (!selection?.rangeCount || selection.isCollapsed) return;
  const range = selection.getRangeAt(0);
  const node = range.commonAncestorContainer;
  const ancestor = node instanceof HTMLElement ? node : node.parentElement;
  const block = ancestor?.closest<HTMLElement>(selectable);
  if (block)
    return {
      block,
      text: selection.toString(),
      rect: range.getBoundingClientRect(),
    };
}

// Some WebViews emit a long press without first creating a native word selection.
function selectWord(element: HTMLElement, x: number, y: number) {
  const block = element.closest(selectable);
  if (!block) return;
  const caret = document.caretPositionFromPoint?.(x, y);
  const range = caret ? undefined : document.caretRangeFromPoint?.(x, y);
  const node = caret?.offsetNode ?? range?.startContainer;
  if (!(node instanceof Text) || !block.contains(node) || !node.length) return;
  const offset = Math.min(
    caret?.offset ?? range?.startOffset ?? 0,
    node.length - 1,
  );
  const selection = window.getSelection();
  selection?.collapse(node, offset + 1);
  selection?.modify("move", "backward", "word");
  selection?.modify("extend", "forward", "word");
}

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return;
  } catch {
    // Some WebViews only expose the synchronous copy command.
  }
  function onCopy(event: ClipboardEvent) {
    event.clipboardData?.setData("text/plain", text);
    event.preventDefault();
  }
  document.addEventListener("copy", onCopy);
  try {
    if (!document.execCommand("copy")) throw new Error("copy");
  } finally {
    document.removeEventListener("copy", onCopy);
  }
}

function positionMenu(menu: HTMLElement, anchor: DOMRect) {
  const { width, height } = menu.getBoundingClientRect();
  const view = window.visualViewport;
  const left = view?.offsetLeft ?? 0;
  const top = view?.offsetTop ?? 0;
  const right = left + (view?.width ?? innerWidth);
  const bottom = top + (view?.height ?? innerHeight);
  const gap = 8;
  const above = anchor.top - height - gap;
  const below = anchor.bottom + gap;
  const preferAbove = anchor.height > 0 || below + height > bottom;
  const y = preferAbove && above >= top + gap ? above : below;
  const x = anchor.width
    ? anchor.left + (anchor.width - width) / 2
    : anchor.left;
  menu.style.left =
    Math.max(left + gap, Math.min(x, right - width - gap)) + "px";
  menu.style.top =
    Math.max(top + gap, Math.min(y, bottom - height - gap)) + "px";
}

export function TextContextMenu() {
  const [menu, setMenu] = useState<Menu | null>(null);
  const allowed = useClipboardAccess((state) => state.allowed);
  const popover = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const element = popover.current;
    if (!element || !menu) return;
    element.showPopover?.();
    const reposition = () => positionMenu(element, menu.anchor);
    reposition();
    // The button group finishes laying out after its custom elements render.
    const observer = new ResizeObserver(reposition);
    observer.observe(element);
    if (menu.keyboard) {
      queueMicrotask(() =>
        element
          .querySelector<HTMLElement>("m3e-button:not([disabled])")
          ?.focus(),
      );
    }
    return () => observer.disconnect();
  }, [menu]);

  useEffect(() => {
    const controller = new AbortController();
    const options = { capture: true, signal: controller.signal };
    let timer: number | undefined;
    let start: PointerEvent | undefined;
    let touchTarget: HTMLElement | undefined;
    let held = false;

    function cancelTimer() {
      window.clearTimeout(timer);
      start = undefined;
    }
    function dismiss() {
      cancelTimer();
      touchTarget = undefined;
      held = false;
      setMenu(null);
    }
    function open(element: HTMLElement, x: number, y: number, touch: boolean) {
      const field = textField(element);
      field?.focus({ preventScroll: true });
      let target = targetFor(element);
      if (!field) {
        const selection = window.getSelection();
        const rects = selection?.rangeCount
          ? selection.getRangeAt(0).getClientRects()
          : [];
        const hitsSelection = Array.from(rects).some(
          (rect) =>
            x >= rect.left &&
            x <= rect.right &&
            y >= rect.top &&
            y <= rect.bottom,
        );
        if (!hitsSelection || !target?.block.contains(element)) {
          if (!touch) return false;
          selectWord(element, x, y);
          target = targetFor(element);
        }
      }
      if (!target || (!field && !target.block.contains(element))) return false;
      setMenu({ target, anchor: touch ? target.rect : new DOMRect(x, y) });
      return true;
    }
    function onPointerDown(event: PointerEvent) {
      if (event.composedPath().includes(popover.current!)) return;
      dismiss();
      const element = event.composedPath()[0];
      if (
        event.pointerType !== "touch" ||
        !event.isPrimary ||
        !(element instanceof HTMLElement)
      )
        return;
      if (!textField(element) && !element.closest(selectable)) return;
      touchTarget = element;
      start = event;
      timer = window.setTimeout(() => {
        held = open(element, event.clientX, event.clientY, true);
      }, 550);
    }
    function onContextMenu(event: MouseEvent) {
      const element = event.composedPath()[0];
      if (!(element instanceof HTMLElement)) return;
      if (open(element, event.clientX, event.clientY, !!touchTarget)) {
        cancelTimer();
        held = !!touchTarget;
      }
    }
    function onSelectionChange() {
      if (popover.current?.contains(document.activeElement)) return;
      const target = targetFor(touchTarget ?? document.activeElement);
      if (touchTarget && target?.text) {
        setMenu({ target, anchor: target.rect });
        return;
      }
      setMenu((current) => {
        if (!current || target?.block !== current.target.block) return null;
        return current.target.text === target.text
          ? current
          : { ...current, target };
      });
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        dismiss();
        return;
      }
      if (
        event.key !== "ContextMenu" &&
        !(event.shiftKey && event.key === "F10")
      )
        return;
      const target = targetFor(document.activeElement);
      if (!target) return;
      event.preventDefault();
      setMenu({ target, anchor: target.rect, keyboard: true });
    }
    document.addEventListener("contextmenu", onContextMenu, options);
    document.addEventListener(
      "paste",
      (event) => {
        const field = textField(event.composedPath()[0]);
        if (!field || field.readOnly || useClipboardAccess.getState().allowed)
          return;
        event.preventDefault();
        M3eSnackbar.open(t("ui.clipboardDisabled"));
      },
      options,
    );
    document.addEventListener("keydown", onKeyDown, options);
    document.addEventListener("pointerdown", onPointerDown, options);
    document.addEventListener(
      "pointermove",
      (event) => {
        if (
          start &&
          Math.hypot(
            event.clientX - start.clientX,
            event.clientY - start.clientY,
          ) > 10
        )
          cancelTimer();
      },
      options,
    );
    document.addEventListener("pointerup", cancelTimer, options);
    document.addEventListener("pointercancel", cancelTimer, options);
    document.addEventListener(
      "touchend",
      (event) => {
        if (held && !event.composedPath().includes(popover.current!))
          event.preventDefault();
        held = false;
      },
      { ...options, passive: false },
    );
    document.addEventListener("selectionchange", onSelectionChange, options);
    document.addEventListener("input", dismiss, options);
    document.addEventListener("scroll", dismiss, options);
    window.addEventListener("blur", dismiss, { signal: controller.signal });
    window.addEventListener("resize", dismiss, options);
    return () => {
      controller.abort();
      cancelTimer();
    };
  }, []);

  function selectAll() {
    if (!menu) return;
    const { block, field } = menu.target;
    if (field) {
      field.focus({ preventScroll: true });
      field.select();
    } else window.getSelection()?.selectAllChildren(block);
    const target = targetFor(block);
    if (target) setMenu({ target, anchor: menu.anchor });
  }

  async function paste(field: Field | undefined) {
    if (!field?.isConnected || field.readOnly || field.disabled) return;
    setMenu(null);
    if (!useClipboardAccess.getState().allowed) return;
    field.focus({ preventScroll: true });
    const { value, selectionStart, selectionEnd } = field;
    try {
      const text = isTauri()
        ? await invoke<string>("plugin:clipboard-manager|read_text")
        : await navigator.clipboard.readText();
      if (
        !text ||
        !useClipboardAccess.getState().allowed ||
        !field.isConnected ||
        field !== document.activeElement ||
        field.value !== value ||
        field.selectionStart !== selectionStart ||
        field.selectionEnd !== selectionEnd
      )
        return;
      // The editing command respects maxlength, undo history and React's input handlers.
      if (!document.execCommand("insertText", false, text))
        throw new Error("paste");
    } catch {
      M3eSnackbar.open(t("ui.pasteFailed"));
    }
  }

  if (!menu) return null;
  return (
    <div
      ref={popover}
      popover="manual"
      className="fixed inset-auto z-50 m-0 w-max overflow-visible bg-transparent p-0"
      onMouseDown={(event) => event.preventDefault()}
    >
      <M3eButtonGroup
        className="[--m3e-button-disabled-container-color:var(--md-sys-color-surface-container-highest)] [--m3e-button-disabled-container-opacity:100%]"
        variant="connected"
        aria-label={t("ui.textActions")}
      >
        <M3eButton
          variant="tonal"
          disabled={!menu.target.text}
          onClick={() => {
            void copyText(menu.target.text).catch(() =>
              M3eSnackbar.open(t("ui.copyFailed")),
            );
            setMenu(null);
          }}
        >
          {t("ui.copy")}
        </M3eButton>
        <M3eButton
          variant="tonal"
          disabled={
            !menu.target.field || menu.target.field.readOnly || !allowed
          }
          onClick={() => void paste(menu.target.field)}
        >
          {t("ui.paste")}
        </M3eButton>
        <M3eButton variant="tonal" onClick={selectAll}>
          {t("ui.selectAll")}
        </M3eButton>
      </M3eButtonGroup>
    </div>
  );
}
