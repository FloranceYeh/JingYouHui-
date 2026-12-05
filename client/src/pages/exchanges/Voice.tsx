import { useEffect, useRef, useState } from "react";
import { M3eButton } from "@m3e/react/button";
import { Icon, ErrorNotice } from "../../components/ui";
import { api } from "../../lib/api";
import { t } from "../../i18n";

interface AudioBatch {
  cursor: number;
  chunks: { seq: number; userId: number; mime: string; data: string }[];
}

function Listener({
  path,
  userId,
  speakerId,
}: {
  path: string;
  userId?: number;
  speakerId?: number;
}) {
  const [context, setContext] = useState<AudioContext | null>(null);
  const [error, setError] = useState<unknown>(null);
  const contextRef = useRef<AudioContext | null>(null);
  useEffect(
    () => () => {
      const current = contextRef.current;
      contextRef.current = null;
      if (current && current.state !== "closed") void current.close();
    },
    [],
  );
  async function listen() {
    if (contextRef.current) return;
    setError(null);
    try {
      const current = new AudioContext();
      contextRef.current = current;
      await current.resume();
      if (contextRef.current === current) setContext(current);
    } catch {
      stop();
      setError(new Error(t("Exchange.playError")));
    }
  }
  function stop() {
    const current = contextRef.current;
    contextRef.current = null;
    setContext(null);
    if (current && current.state !== "closed") void current.close();
  }
  useEffect(() => {
    const player = context;
    if (!player) return;
    const playing = new Set<AudioBufferSourceNode>();
    const controller = new AbortController();
    const { signal } = controller;
    const nextStart = new Map<number, number>();
    let cursor: number | undefined;
    let timer = 0;
    async function receive(audioContext: AudioContext) {
      try {
        const { data } = await api.get<AudioBatch>(path, {
          params: { after: cursor },
          signal,
        });
        cursor = data.cursor;
        for (const clip of data.chunks) {
          if (
            signal.aborted ||
            contextRef.current !== context ||
            clip.userId === userId
          )
            continue;
          const bytes = Uint8Array.from(atob(clip.data), (c) =>
            c.charCodeAt(0),
          );
          const buffer = await audioContext.decodeAudioData(bytes.buffer);
          if (signal.aborted || contextRef.current !== context) return;
          const source = audioContext.createBufferSource();
          source.buffer = buffer;
          source.connect(audioContext.destination);
          const start = Math.max(
            audioContext.currentTime,
            nextStart.get(clip.userId) ?? 0,
          );
          source.onended = () => {
            playing.delete(source);
            source.disconnect();
          };
          source.start(start);
          playing.add(source);
          nextStart.set(clip.userId, start + buffer.duration);
        }
        if (!signal.aborted)
          timer = window.setTimeout(() => void receive(audioContext), 450);
      } catch (reason) {
        if (signal.aborted || contextRef.current !== context) return;
        stop();
        setError(
          reason instanceof DOMException
            ? new Error(t("Exchange.playError"))
            : reason,
        );
      }
    }
    void receive(player);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
      for (const source of playing) source.stop();
    };
  }, [path, userId, speakerId, context]);
  return (
    <div>
      <M3eButton
        variant="tonal"
        onClick={() => (context ? stop() : void listen())}
      >
        <Icon slot="icon" name={context ? "headset_off" : "headphones"} />
        {t(context ? "Exchange.stopListening" : "Exchange.listen")}
      </M3eButton>
      <ErrorNotice error={error} />
    </div>
  );
}

function Microphone({ path }: { path: string }) {
  const [state, setState] = useState<"off" | "asking" | "on">("off");
  const [error, setError] = useState<unknown>(null);
  const session = useRef<AbortController | null>(null);
  function stop() {
    session.current?.abort();
    session.current = null;
    setState("off");
  }
  useEffect(
    () => () => {
      session.current?.abort();
      session.current = null;
    },
    [],
  );
  async function broadcast() {
    if (session.current) return;
    const controller = new AbortController();
    session.current = controller;
    const { signal } = controller;
    setError(null);
    setState("asking");
    try {
      if (
        !navigator.mediaDevices?.getUserMedia ||
        typeof MediaRecorder === "undefined"
      )
        throw new Error(t("Exchange.noRecorder"));
      const mimeType = [
        "audio/webm;codecs=opus",
        "audio/mp4",
        "audio/ogg;codecs=opus",
      ].find((type) => MediaRecorder.isTypeSupported(type));
      if (!mimeType) throw new Error(t("Exchange.noRecorder"));
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const release = () => stream.getTracks().forEach((track) => track.stop());
      if (signal.aborted) {
        release();
        return;
      }
      signal.addEventListener("abort", release, { once: true });
      const recorder = new MediaRecorder(stream, {
        mimeType,
        audioBitsPerSecond: 48000,
      });
      let timer = 0;
      let pendingUploads = 0;
      let uploads = Promise.resolve();
      const fail = (reason: unknown) => {
        if (signal.aborted) return;
        stop();
        setError(reason);
      };
      signal.addEventListener(
        "abort",
        () => {
          window.clearTimeout(timer);
          if (recorder.state !== "inactive") recorder.stop();
        },
        { once: true },
      );
      stream
        .getAudioTracks()[0]
        .addEventListener(
          "ended",
          () => fail(new Error(t("Exchange.deviceEnded"))),
          { once: true },
        );
      recorder.onerror = () => fail(new Error(t("Exchange.deviceEnded")));
      recorder.ondataavailable = ({ data }) => {
        if (!data.size || signal.aborted) return;
        if (pendingUploads >= 4) {
          fail(new Error(t("Exchange.slowUpload")));
          return;
        }
        pendingUploads++;
        uploads = uploads
          .then(async () => {
            if (signal.aborted) return;
            const form = new FormData();
            form.append(
              "audio",
              data,
              "voice." +
                (mimeType.includes("mp4")
                  ? "mp4"
                  : mimeType.includes("ogg")
                    ? "ogg"
                    : "webm"),
            );
            await api.post(path, form, { signal });
          })
          .catch(fail)
          .finally(() => {
            pendingUploads--;
          });
      };
      function startClip() {
        if (signal.aborted) return;
        try {
          recorder.start();
          timer = window.setTimeout(() => {
            if (recorder.state === "recording") recorder.stop();
          }, 1000);
        } catch (reason) {
          fail(reason);
        }
      }
      recorder.onstop = startClip;
      setState("on");
      startClip();
    } catch (reason) {
      if (signal.aborted) return;
      stop();
      setError(
        reason instanceof DOMException
          ? new Error(t("Exchange.micPermission"))
          : reason,
      );
    }
  }
  return (
    <div>
      <M3eButton
        variant={state === "on" ? "filled" : "outlined"}
        onClick={() => (state === "off" ? void broadcast() : stop())}
      >
        <Icon slot="icon" name={state === "off" ? "mic" : "mic_off"} />
        {t(
          state === "off"
            ? "Exchange.startMic"
            : state === "asking"
              ? "Exchange.cancelMic"
              : "Exchange.stopMic",
        )}
      </M3eButton>
      <ErrorNotice error={error} />
    </div>
  );
}

export function Voice({
  roomId,
  speakerId,
  userId,
  canSpeak,
}: {
  roomId: number;
  speakerId?: number;
  userId?: number;
  canSpeak: boolean;
}) {
  const path = "/exchanges/" + roomId + "/audio";
  return (
    <div className="flex flex-wrap items-start gap-3">
      <Listener path={path} userId={userId} speakerId={speakerId} />
      {canSpeak && <Microphone path={path} />}
    </div>
  );
}
