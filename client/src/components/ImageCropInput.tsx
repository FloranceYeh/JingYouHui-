import { useEffect, useId, useRef, useState } from "react";
import Cropper from "cropperjs";
import "cropperjs/dist/cropper.css";
import { M3eDialog, type M3eDialogElement } from "@m3e/react/dialog";
import { M3eButton } from "@m3e/react/button";
import {
  M3eAutocomplete,
  type M3eAutocompleteElement,
} from "@m3e/react/autocomplete";
import { M3eFormField } from "@m3e/react/form-field";
import { M3eOption } from "@m3e/react/option";
import {
  M3eSlider,
  M3eSliderThumb,
  type M3eSliderThumbElement,
} from "@m3e/react/slider";
import { t } from "../i18n";
import { cropImage, type ImagePurpose } from "../lib/cropImage";
import { Icon } from "./ui";

const acceptedTypes = ["image/png", "image/jpeg", "image/webp"];
const presetRatios = ["16:9", "9:16", "4:3", "3:4"];
type Ratio = "free" | "original" | number;

function parseRatio(text: string): Ratio | null {
  const value = text.trim().normalize("NFKC");
  if (!value || value === t("imageCrop.free")) return "free";
  if (value === t("imageCrop.original")) return "original";
  const parts = /^(\d+(?:\.\d+)?)\s*:\s*(\d+(?:\.\d+)?)$/.exec(value);
  if (!parts) return null;
  const ratio = Number(parts[1]) / Number(parts[2]);
  return Number.isFinite(ratio) && ratio > 0 ? ratio : null;
}

function aspectRatio(ratio: Ratio, editor: Cropper) {
  if (ratio === "free") return NaN;
  if (ratio !== "original") return ratio;
  const { naturalWidth, naturalHeight } = editor.getCanvasData();
  return naturalWidth / naturalHeight;
}

function fitScale(editor: Cropper) {
  const container = editor.getContainerData();
  const canvas = editor.getCanvasData();
  return Math.min(
    container.width / canvas.naturalWidth,
    container.height / canvas.naturalHeight,
  );
}

// Position the canvas before restoring the selection so an old crop box cannot
// constrain the new orientation or viewport.
function placeCrop(
  instance: Cropper,
  area: Cropper.Data,
  zoom: number,
  ratio: Ratio | "avatar",
) {
  instance.clear().rotateTo(area.rotate);
  const aspect = ratio === "avatar" ? 1 : aspectRatio(ratio, instance);
  const bounds = instance.getContainerData();
  const scale = Math.min(
    fitScale(instance) * zoom,
    bounds.width / area.width,
    bounds.height / area.height,
  );
  instance.zoomTo(scale);
  instance.moveTo(
    bounds.width / 2 - (area.x + area.width / 2) * scale,
    bounds.height / 2 - (area.y + area.height / 2) * scale,
  );
  instance.setAspectRatio(aspect).crop();
  // Fit a locked ratio inside the selected region after turning the image.
  const width = aspect
    ? Math.min(area.width, area.height * aspect)
    : area.width;
  const height = aspect ? width / aspect : area.height;
  instance.setData({
    x: area.x + (area.width - width) / 2,
    y: area.y + (area.height - height) / 2,
    width,
    height,
  });
}

export function ImageCropInput({
  purpose,
  label,
  disabled,
  onConfirm,
}: {
  purpose: ImagePurpose;
  label: string;
  disabled?: boolean;
  onConfirm: (file: File) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<File | null>(null);
  const [error, setError] = useState("");
  return (
    <>
      <M3eButton
        type="button"
        variant={purpose === "avatar" ? "text" : "tonal"}
        disabled={disabled}
        onClick={() => input.current?.click()}
      >
        {label}
      </M3eButton>
      <input
        hidden
        ref={input}
        type="file"
        accept={acceptedTypes.join(",")}
        onChange={({ currentTarget }) => {
          const file = currentTarget.files?.[0];
          currentTarget.value = "";
          if (!file) return;
          if (!acceptedTypes.includes(file.type))
            return setError(t(`errors.${purpose}Type`));
          if (file.size > 20 * 1024 ** 2)
            return setError(t("imageCrop.sourceTooLarge"));
          setError("");
          setPending(file);
        }}
      />
      {error && (
        <p className="error-notice" role="alert">
          {error}
        </p>
      )}
      {pending && (
        <ImageCropDialog
          file={pending}
          purpose={purpose}
          onCancel={() => setPending(null)}
          onConfirm={(result) => {
            setPending(null);
            onConfirm(result);
          }}
        />
      )}
    </>
  );
}

function ImageCropDialog({
  file,
  purpose,
  onConfirm,
  onCancel,
}: {
  file: File;
  purpose: ImagePurpose;
  onConfirm: (file: File) => void;
  onCancel: () => void;
}) {
  const dialog = useRef<M3eDialogElement>(null);
  const image = useRef<HTMLImageElement | null>(null);
  const editor = useRef<Cropper | null>(null);
  const [src, setSrc] = useState("");
  const [loadedSrc, setLoadedSrc] = useState("");
  const [zoom, setZoom] = useState(1);
  const ratioId = useId();
  const [ratioText, setRatioText] = useState(() => t("imageCrop.free"));
  const invalidRatio = parseRatio(ratioText) === null;
  const ratioOptions = [
    t("imageCrop.free"),
    t("imageCrop.original"),
    ...presetRatios,
  ];
  const ratioRef = useRef<Ratio>("free");
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const avatar = purpose === "avatar";

  useEffect(() => {
    const url = URL.createObjectURL(file);
    setSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    const element = image.current;
    if (!element || !loadedSrc || loadedSrc !== src) return;
    const container = element.parentElement!;
    let selection: Cropper.Data | undefined;
    let relativeZoom = 1;
    function createEditor() {
      const instance = new Cropper(element!, {
        aspectRatio: avatar ? 1 : NaN,
        autoCropArea: 1,
        viewMode: 1,
        dragMode: "move",
        cropBoxMovable: !avatar,
        cropBoxResizable: !avatar,
        borderRadius: avatar ? "50%" : 0,
        guides: !avatar,
        background: false,
        responsive: false,
        toggleDragModeOnDblclick: false,
        checkOrientation: false, // Use the browser-decoded orientation in both preview and export.
        minContainerHeight: 1,
        minContainerWidth: 1,
        minCropBoxWidth: 20,
        minCropBoxHeight: 20,
        ready() {
          if (selection)
            placeCrop(
              instance,
              selection,
              relativeZoom,
              avatar ? "avatar" : ratioRef.current,
            );
          setReady(true);
        },
        crop() {
          const canvas = instance.getCanvasData();
          const next = canvas.width / canvas.naturalWidth / fitScale(instance);
          if (Number.isFinite(next)) setZoom(next);
        },
        zoom(e) {
          const relative = e.detail.ratio / fitScale(instance);
          if (relative < 0.9999 || relative > 3.0001) e.preventDefault();
        },
      });
      return instance;
    }
    editor.current = createEditor();
    const observer = new ResizeObserver(() => {
      const current = editor.current;
      if (!current) return;
      const bounds = current.getContainerData();
      if (
        !bounds.width ||
        (bounds.width === container.clientWidth &&
          bounds.height === container.clientHeight)
      )
        return;
      selection = current.getData();
      const canvas = current.getCanvasData();
      relativeZoom = canvas.width / canvas.naturalWidth / fitScale(current);
      current.destroy();
      setReady(false);
      editor.current = createEditor();
    });
    observer.observe(container);
    return () => {
      observer.disconnect();
      editor.current?.destroy();
      editor.current = null;
    };
  }, [src, loadedSrc, avatar]);

  function changeRatio(text: string) {
    setRatioText(text);
    const next = parseRatio(text);
    if (next === null || next === ratioRef.current) return;
    ratioRef.current = next;
    if (editor.current)
      editor.current.setAspectRatio(aspectRatio(next, editor.current));
  }

  function rotate() {
    const instance = editor.current;
    if (!instance || !ready) return;
    const before = instance.getData();
    const { naturalHeight } = instance.getCanvasData();
    placeCrop(
      instance,
      {
        ...before,
        rotate: (before.rotate + 90) % 360,
        x: naturalHeight - before.y - before.height,
        y: before.x,
        width: before.height,
        height: before.width,
      },
      zoom,
      avatar ? "avatar" : ratioRef.current,
    );
  }

  async function confirm() {
    if (!image.current || !editor.current || !ready || busy) return;
    setBusy(true);
    try {
      const result = await cropImage(
        image.current,
        file,
        editor.current.getData(true),
        purpose,
      );
      if (dialog.current?.open) onConfirm(result);
    } catch {
      setError(t("imageCrop.exportError"));
      setBusy(false);
    }
  }

  return (
    <M3eDialog
      ref={dialog}
      className="[--m3e-dialog-max-height:calc(100dvh_-_1rem)] [--m3e-dialog-max-width:min(40rem,calc(100vw_-_1rem))] [--m3e-dialog-min-width:0px]"
      open
      onClosed={onCancel}
    >
      <h2 slot="header">
        {t(avatar ? "imageCrop.avatar" : "imageCrop.poster")}
      </h2>
      <div
        className="grid h-[min(28rem,calc(100dvh-11.25rem))] w-[min(32rem,calc(100vw-4rem))] grid-rows-[minmax(0,1fr)_auto] gap-3 py-1.5
          min-[32rem]:[@media(max-height:32rem)]:w-[min(36rem,calc(100vw-4rem))]
          min-[32rem]:[@media(max-height:32rem)]:grid-cols-[minmax(0,1fr)_minmax(0,1.8fr)]
          min-[32rem]:[@media(max-height:32rem)]:grid-rows-[minmax(0,1fr)]"
      >
        <div className="relative min-h-0 overflow-hidden rounded-xl bg-surface-container-low">
          {src && (
            <div
              role="group"
              tabIndex={0}
              aria-label={t("imageCrop.area")}
              onKeyDown={(event) => {
                const instance = editor.current;
                if (!instance || !ready) return;
                const step = event.shiftKey ? 10 : 1;
                const dx =
                  event.key === "ArrowRight"
                    ? step
                    : event.key === "ArrowLeft"
                      ? -step
                      : 0;
                const dy =
                  event.key === "ArrowDown"
                    ? step
                    : event.key === "ArrowUp"
                      ? -step
                      : 0;
                if (!dx && !dy) return;
                event.preventDefault();
                if (avatar) instance.move(dx, dy);
                else {
                  const box = instance.getCropBoxData();
                  instance.setCropBoxData({
                    left: box.left + dx,
                    top: box.top + dy,
                  });
                }
              }}
              className={
                avatar
                  ? "h-full [&_.cropper-view-box]:rounded-full [&_.cropper-face]:rounded-full"
                  : "h-full [&_.cropper-point]:bg-primary! [&_.cropper-point]:opacity-100! [&_.cropper-point]:before:absolute [&_.cropper-point]:before:-inset-2 [&_.cropper-point]:before:content-[''] [&_.cropper-point:is(.point-ne,.point-nw,.point-se,.point-sw)]:size-3! [&_.point-ne]:right-0! [&_.point-ne]:top-0! [&_.point-nw]:left-0! [&_.point-nw]:top-0! [&_.point-se]:bottom-0! [&_.point-se]:right-0! [&_.point-sw]:bottom-0! [&_.point-sw]:left-0!"
              }
            >
              <img
                ref={image}
                src={src}
                alt={file.name}
                className="block max-w-full"
                onLoad={({ currentTarget }) => {
                  const { naturalWidth, naturalHeight } = currentTarget;
                  if (naturalWidth * naturalHeight > 50_000_000)
                    return setError(t("errors.imagePixels"));
                  setLoadedSrc(src);
                }}
                onError={() => setError(t("imageCrop.readError"))}
              />
            </div>
          )}
          {(error || invalidRatio) && (
            <p
              id={ratioId + "-error"}
              className="absolute inset-x-0 bottom-0 bg-surface-container px-3 py-2 text-sm text-on-surface"
              role="alert"
            >
              {invalidRatio ? t("imageCrop.invalidRatio") : error}
            </p>
          )}
        </div>
        <div className="grid min-w-0 content-center gap-2">
          <div className="flex items-center gap-3">
            <span className="text-sm">{t("imageCrop.zoom")}</span>
            <M3eSlider className="min-w-0 flex-1" min={1} max={3} step={0.01}>
              <M3eSliderThumb
                aria-label={t("imageCrop.zoom")}
                value={zoom}
                onInput={(e) => {
                  const instance = editor.current;
                  if (instance && ready)
                    instance.zoomTo(
                      ((e.currentTarget as M3eSliderThumbElement).value ?? 1) *
                        fitScale(instance),
                    );
                }}
              />
            </M3eSlider>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <M3eButton
              variant="text"
              type="button"
              disabled={!ready}
              onClick={rotate}
            >
              <Icon name="rotate_right" slot="icon" />
              {t("imageCrop.rotate")}
            </M3eButton>
            {!avatar && (
              <>
                <M3eFormField
                  variant="outlined"
                  className="min-w-0 flex-1"
                  hideSubscript="always"
                >
                  <label slot="label" htmlFor={ratioId}>
                    {t("imageCrop.ratio")}
                  </label>
                  <input
                    id={ratioId}
                    value={ratioText}
                    disabled={!ready || busy}
                    aria-invalid={invalidRatio || undefined}
                    aria-errormessage={
                      invalidRatio ? ratioId + "-error" : undefined
                    }
                    onFocus={(e) => e.currentTarget.select()}
                    onChange={(e) => changeRatio(e.currentTarget.value)}
                    onBlur={() => {
                      if (!ratioText.trim()) changeRatio(t("imageCrop.free"));
                    }}
                  />
                </M3eFormField>
                <M3eAutocomplete
                  htmlFor={ratioId}
                  hideNoData
                  noDataLabel=""
                  filter={(option, term) =>
                    ratioOptions.includes(term) ||
                    option.value.includes(term.trim().normalize("NFKC"))
                  }
                  onChange={(e) => {
                    const selected = (e.currentTarget as M3eAutocompleteElement)
                      .value;
                    if (selected) changeRatio(selected);
                  }}
                >
                  {ratioOptions.map((value) => (
                    <M3eOption
                      key={value}
                      value={value}
                      selected={value === ratioText}
                    >
                      {value}
                    </M3eOption>
                  ))}
                </M3eAutocomplete>
              </>
            )}
          </div>
        </div>
      </div>
      <div slot="actions" className="justify-end">
        <M3eButton
          type="button"
          variant="text"
          onClick={() => void dialog.current?.hide()}
        >
          {t("Teams.cancel")}
        </M3eButton>
        <M3eButton
          type="button"
          variant="filled"
          disabled={!ready || busy || invalidRatio}
          onClick={() => void confirm()}
        >
          {t("Teams.confirm")}
        </M3eButton>
      </div>
    </M3eDialog>
  );
}
