import { useEffect, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { ErrorNotice, Icon, PageTitle } from "../../components/ui";
import { api } from "../../lib/api";
import { useAuth } from "../../lib/store";
import { RoomSettings, initialSetup, settingsPayload } from "./RoomSettings";
import { BodyLayout, webLink } from "./RoomContent";
import { loadDraft, persistDraft, type Draft } from "./exchangeDraft";
import type { Room } from "./types";
import "./editor.css";

const blank: Draft = {
  ...initialSetup,
  title: "",
  body: "",
  durationMinutes: "60",
  voiceEnabled: true,
  files: [],
};
const pickers = [
  {
    kind: "image",
    label: "插入图片",
    icon: "image",
    accept: "image/png,image/jpeg,image/webp",
  },
  { kind: "video", label: "插入视频", icon: "videocam", accept: "video/mp4" },
  { kind: "file", label: "插入附件", icon: "attach_file", accept: "" },
];
function fileKind(file: File) {
  if (["image/jpeg", "image/webp", "image/png"].includes(file.type))
    return "image";
  return file.type === "video/mp4" ? "video" : "file";
}
function LocalMedia({ file }: { file: File }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    const local = URL.createObjectURL(file);
    setUrl(local);
    return () => URL.revokeObjectURL(local);
  }, [file]);
  if (!url) return null;
  const kind = fileKind(file);
  if (kind === "image") return <img src={url} alt={file.name} />;
  if (kind === "video")
    return (
      <video
        src={url}
        controls
        playsInline
        preload="metadata"
        aria-label={file.name}
      />
    );
  return (
    <a className="ex-download" href={url} download={file.name}>
      <Icon name="download" />
      {file.name}
    </a>
  );
}
export function CreateRoom() {
  const user = useAuth((s) => s.user);
  const schoolId = useAuth((s) => s.school?.id);
  const key = String(schoolId) + "/" + user?.id;
  const cache = useQueryClient();
  const navigate = useNavigate();
  const [draft, setDraft] = useState<Draft>(blank);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(false);
  const [link, setLink] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState<unknown>(null);
  const text = useRef<HTMLTextAreaElement>(null);
  const range = useRef({ start: 0, end: 0 });
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const latest = useRef<Draft | null>(null);
  const lastFiles = useRef<File[] | null>(null);
  const alive = useRef(false);
  const publishing = useRef<AbortController | null>(null);
  const revision = useRef(0);
  async function save(current: Draft, serial: number) {
    try {
      await persistDraft(key, current, current.files !== lastFiles.current);
      lastFiles.current = current.files;
      if (alive.current && serial === revision.current)
        setNotice("草稿已保存到本机");
    } catch {
      if (alive.current && serial === revision.current)
        setNotice("本机草稿保存失败，请检查存储空间");
    }
  }
  useEffect(() => {
    let active = true;
    alive.current = true;
    void loadDraft(key)
      .then((found) => {
        if (!active) return;
        if (found) {
          setDraft(found);
          lastFiles.current = found.files;
          setNotice("已恢复本机草稿");
        }
      })
      .catch(() => {
        if (active) setNotice("本机草稿暂不可用");
      })
      .finally(() => {
        if (active) setReady(true);
      });
    return () => {
      active = false;
      alive.current = false;
      publishing.current?.abort();
      clearTimeout(timer.current);
      if (latest.current) void save(latest.current, revision.current);
    };
  }, [key]);
  function change(update: Partial<Draft>) {
    const next = { ...draft, ...update };
    setDraft(next);
    latest.current = next;
    const serial = ++revision.current;
    setNotice("正在保存草稿…");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void save(next, serial), 450);
  }
  function remember() {
    if (text.current)
      range.current = {
        start: text.current.selectionStart,
        end: text.current.selectionEnd,
      };
  }
  function insert(value: string, files = draft.files) {
    const { start, end } = range.current;
    const body = draft.body.slice(0, start) + value + draft.body.slice(end);
    if (body.length > 8000) {
      setError(new Error("正文最多 8000 字，请缩短后再插入。"));
      return false;
    }
    change({ body, files });
    const position = start + value.length;
    range.current = { start: position, end: position };
    requestAnimationFrame(() => {
      text.current?.focus();
      text.current?.setSelectionRange(position, position);
    });
    setError(null);
    return true;
  }
  function attach(files: File[], expected: string) {
    if (!files.length) return;
    const all = [...draft.files, ...files];
    if (
      all.length > 6 ||
      all.filter((f) => fileKind(f) === "video").length > 1
    ) {
      setError(new Error("最多上传 6 个文件，其中 MP4 限 1 个。"));
      return;
    }
    for (const f of files) {
      const kind = fileKind(f);
      const max = kind === "image" ? 5 : kind === "video" ? 30 : 10;
      if (
        (expected !== "file" && expected !== kind) ||
        (kind === "file" && /^(image|video)\//.test(f.type)) ||
        f.size === 0 ||
        f.size > max * 1024 * 1024
      ) {
        setError(
          new Error(
            f.name +
              " 格式或大小不符合要求。图片限 5 MB，MP4 限 30 MB，其他附件限 10 MB。",
          ),
        );
        return;
      }
    }
    insert(
      files
        .map((_, i) => "[[media:" + (draft.files.length + i + 1) + "]]")
        .join("\n"),
      all,
    );
  }
  function remove(index: number) {
    const body = draft.body.replace(/\[\[media:(\d+)\]\]/g, (token, n) => {
      const i = Number(n) - 1;
      return i === index
        ? ""
        : i > index && i < draft.files.length
          ? "[[media:" + i + "]]"
          : token;
    });
    range.current = {
      start: Math.min(range.current.start, body.length),
      end: Math.min(range.current.end, body.length),
    };
    change({ body, files: draft.files.filter((_, i) => i !== index) });
  }
  async function clearDraft() {
    clearTimeout(timer.current);
    ++revision.current;
    setBusy(true);
    latest.current = null;
    try {
      await persistDraft(key, null);
      if (!alive.current) return;
      lastFiles.current = null;
      setDraft(blank);
      setNotice("草稿已清除");
      setError(null);
      range.current = { start: 0, end: 0 };
      setLink(null);
    } catch (reason) {
      if (alive.current) setError(reason);
    } finally {
      if (alive.current) setBusy(false);
    }
  }
  async function publish(event: FormEvent) {
    event.preventDefault();
    if (publishing.current || !ready) return;
    const controller = new AbortController();
    publishing.current = controller;
    setBusy(true);
    setError(null);
    try {
      const data = new FormData();
      for (const [name, value] of Object.entries({
        title: draft.title,
        body: draft.body,
        durationMinutes: draft.durationMinutes,
        voiceEnabled: draft.voiceEnabled,
        ...settingsPayload(draft),
      }))
        data.set(name, String(value));
      draft.files.forEach((file) => data.append("media", file, file.name));
      const result = await api.post<Room>("/exchanges", data, {
        signal: controller.signal,
        timeout: 180000,
      });
      clearTimeout(timer.current);
      ++revision.current;
      latest.current = null;
      await persistDraft(key, null).catch(() => {});
      void cache.invalidateQueries({ queryKey: ["exchanges"] });
      if (alive.current)
        navigate("/exchanges/" + result.data.id, { replace: true });
    } catch (reason) {
      if (alive.current) setError(reason);
    } finally {
      publishing.current = null;
      if (alive.current) setBusy(false);
    }
  }
  return (
    <div className={"ex-editor " + (preview ? "ex-show-preview" : "")}>
      <PageTitle title="发起交流会" />
      <div className="ex-mobile-tabs">
        {["编辑", "预览"].map((label, i) => (
          <button
            type="button"
            key={label}
            aria-pressed={preview === Boolean(i)}
            onClick={() => setPreview(Boolean(i))}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="ex-columns">
        <form onSubmit={publish} className="ex-compose">
          <fieldset disabled={!ready || busy}>
            <div className="ex-heading">
              <Icon name="edit_note" />
              <h2>编辑交流会</h2>
            </div>
            <label className="ex-field">
              交流主题
              <input
                name="title"
                maxLength={100}
                value={draft.title}
                required
                pattern=".*\S.*"
                placeholder="为这次交流起个名字"
                onChange={(e) => change({ title: e.target.value })}
              />
            </label>
            <div className="ex-writing">
              <div className="ex-toolbar" role="toolbar" aria-label="正文工具">
                <button
                  type="button"
                  title="加粗"
                  aria-label="加粗"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() =>
                    insert(
                      "**" +
                        (draft.body.slice(
                          range.current.start,
                          range.current.end,
                        ) || "重点内容") +
                        "**",
                    )
                  }
                >
                  <Icon name="format_bold" />
                </button>
                <button
                  type="button"
                  title="插入链接"
                  aria-label="插入链接"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => setLink("")}
                >
                  <Icon name="link" />
                </button>
                <button
                  type="button"
                  title="保存草稿"
                  aria-label="保存草稿"
                  onClick={() => {
                    clearTimeout(timer.current);
                    void save(draft, ++revision.current);
                  }}
                >
                  <Icon name="save" />
                </button>
                {pickers.map((p) => (
                  <span key={p.kind}>
                    <button
                      type="button"
                      title={p.label}
                      aria-label={p.label}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() =>
                        document.getElementById("ex-pick-" + p.kind)?.click()
                      }
                    >
                      <Icon name={p.icon} />
                    </button>
                    <input
                      hidden
                      id={"ex-pick-" + p.kind}
                      aria-label={p.label}
                      name="media"
                      type="file"
                      multiple={p.kind !== "video"}
                      accept={p.accept || undefined}
                      onChange={(e) => {
                        attach(Array.from(e.target.files ?? []), p.kind);
                        e.target.value = "";
                      }}
                    />
                  </span>
                ))}
              </div>
              {link !== null && (
                <div className="ex-link">
                  <input
                    aria-label="链接地址"
                    autoFocus
                    type="url"
                    placeholder="https://"
                    value={link}
                    onChange={(e) => setLink(e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const href = webLink(link);
                      if (!href) {
                        setError(
                          new Error("请输入完整的 HTTP 或 HTTPS 链接。"),
                        );
                        return;
                      }
                      const label = (
                        draft.body.slice(
                          range.current.start,
                          range.current.end,
                        ) || "查看链接"
                      ).replace(/[\]\n]/g, " ");
                      if (
                        insert(
                          "[" + label + "](" + href.replace(/\)/g, "%29") + ")",
                        )
                      )
                        setLink(null);
                    }}
                  >
                    插入
                  </button>
                  <button type="button" onClick={() => setLink(null)}>
                    取消
                  </button>
                </div>
              )}
              <textarea
                aria-label="交流内容"
                name="body"
                ref={text}
                value={draft.body}
                maxLength={8000}
                placeholder="写下交流内容，可在光标处插入图片、视频或附件…"
                onSelect={remember}
                onBlur={remember}
                onChange={(e) => {
                  remember();
                  change({ body: e.target.value });
                }}
              />
              <div className="ex-count">{draft.body.length} / 8000</div>
            </div>
            {draft.files.length > 0 && (
              <ul className="ex-files">
                {draft.files.map((f, i) => (
                  <li key={i}>
                    <Icon name="attachment" />
                    <span>{f.name}</span>
                    <button
                      aria-label={"移除 " + f.name}
                      type="button"
                      onClick={() => remove(i)}
                    >
                      <Icon name="close" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <div className="ex-heading">
              <Icon name="tune" />
              <h3>交流设置</h3>
            </div>
            <RoomSettings value={draft} onChange={change} />
            <div className="ex-setup">
              <label>
                交流时长（分钟）
                <input
                  type="number"
                  name="durationMinutes"
                  min="1"
                  max="1440"
                  required
                  value={draft.durationMinutes}
                  onChange={(e) => change({ durationMinutes: e.target.value })}
                />
              </label>
              <label className="ex-check">
                <input
                  type="checkbox"
                  name="voiceEnabled"
                  checked={draft.voiceEnabled}
                  onChange={(e) => change({ voiceEnabled: e.target.checked })}
                />
                开启现场语音
              </label>
            </div>
            <ErrorNotice error={error} />
            <div className="ex-actions">
              <button type="submit" className="ex-publish">
                {busy ? "正在发布…" : "发布交流会"}
              </button>

              <button type="button" onClick={() => void clearDraft()}>
                清除草稿
              </button>
            </div>
            <small role="status">{notice}</small>
          </fieldset>
        </form>
        <aside className="ex-preview">
          <div className="ex-heading">
            <Icon name="visibility" />
            <h2>发布预览</h2>
          </div>
          <article>
            <div className="ex-preview-meta">
              {draft.roomType === "activity" ? "活动交流" : "自由交流"}
              {draft.association.label ? " · " + draft.association.label : ""}
            </div>
            <h3>{draft.title || "交流主题"}</h3>
            <p className="ex-byline">
              {user?.name} · {draft.durationMinutes || "—"} 分钟
              {draft.voiceEnabled ? " · 现场语音" : ""}
            </p>
            <BodyLayout
              body={
                draft.body ||
                (!draft.files.length ? "交流内容将在这里显示" : "")
              }
              count={draft.files.length}
              renderMedia={(i) => <LocalMedia file={draft.files[i]} />}
            />
          </article>
        </aside>
      </div>
    </div>
  );
}
