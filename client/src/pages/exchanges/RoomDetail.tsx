import { useEffect, useState } from "react";
import { useParams, Link, useLocation } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { M3eButton } from "@m3e/react/button";
import {
  ErrorNotice,
  Field,
  Loading,
  PageTitle,
  Icon,
} from "../../components/ui";
import { api } from "../../lib/api";
import { useAuth } from "../../lib/store";
import { t } from "../../i18n";
import { type Details, formatTime } from "./types";
import { RoomContent } from "./RoomContent";
import { RoomSettings, settingsPayload, type RoomSetup } from "./RoomSettings";
import { RoomCover } from "./RoomCover";
import { UserAvatar } from "../../components/UserAvatar";
import "./room.css";
import { Voice } from "./Voice";

export function RoomDetail() {
  const { id } = useParams();
  const { pathname } = useLocation();
  const user = useAuth((state) => state.user);
  const school = useAuth((state) => state.school?.id);
  const cache = useQueryClient();
  const path = "/exchanges/" + id;
  const key = ["exchange", school, user?.id, user?.role, id];
  const query = useQuery({
    queryKey: key,
    queryFn: async ({ signal }) =>
      (await api.get<Details>(path, { signal })).data,
    refetchInterval: ({ state }) =>
      state.data?.status === "live" ? 1500 : 6000,
    retry: false,
  });
  const [now, setNow] = useState(Date.now);
  const room = query.data;
  useEffect(() => {
    if (room?.status !== "live") return;
    const delay = new Date(room.endsAt).valueOf() - Date.now();
    setNow(Date.now());
    if (delay < 0) return;
    const timeout = window.setTimeout(() => {
      setNow(Date.now());
      void query.refetch();
    }, delay + 1);
    return () => window.clearTimeout(timeout);
  }, [room?.endsAt, room?.status, query.refetch]);
  const command = useMutation({
    mutationFn: (op: { route: string; method: string; data?: unknown }) =>
      api.request({ url: path + op.route, method: op.method, data: op.data }),
    onSettled: () =>
      Promise.all([
        cache.invalidateQueries({ queryKey: key }),
        cache.invalidateQueries({ queryKey: ["exchanges"] }),
      ]),
  });
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [manageOpen, setManageOpen] = useState(false);
  const [comment, setComment] = useState("");
  if (query.isPending) return <Loading />;
  if (!room || query.isError) return <ErrorNotice error={query.error} />;
  const live = room.status === "live" && new Date(room.endsAt).valueOf() > now;
  const host =
    !!user && user.schoolId === room.schoolId && user.id === room.host.id;
  const participant = !!user && user.schoolId === room.schoolId;
  const speaking = participant && user.id === room.speaker?.id;
  const busy = command.isPending;
  const act = (route: string, method = "POST", data?: unknown) =>
    command.mutate({ route, method, data });
  const login = (
    <Link className="underline" to="/account/login" state={{ from: pathname }}>
      {t("Exchange.login")}
    </Link>
  );
  return (
    <div className="room-story">
      <PageTitle title={t("Exchange.title")} />
      <header className="room-stage">
        <RoomCover room={room} />
        <div className="room-stage-copy">
          <div className="room-meta">
            <Icon name={room.roomType === "activity" ? "event" : "forum"} />
            {room.roomType === "activity" ? "活动交流会" : "自由交流"}
            {room.association?.label && <span>· {room.association.label}</span>}
          </div>
          <h2 className="room-title">{room.title}</h2>
          <div className="room-byline">
            <UserAvatar user={room.host} />
            <strong>{room.host.name}</strong>
            <span>主持人</span>
            <Icon name="schedule" />
            <time>
              {formatTime(room.createdAt)} — {formatTime(room.endsAt)}
            </time>
          </div>
          <div className="room-actions">
            {live && (
              <button
                className="room-action"
                aria-label="语音面板"
                aria-expanded={voiceOpen}
                onClick={() => setVoiceOpen(!voiceOpen)}
              >
                <Icon name={room.voiceEnabled ? "mic" : "mic_off"} />
                现场语音
              </button>
            )}
            {host && live && (
              <button
                className="room-action"
                aria-expanded={manageOpen}
                onClick={() => setManageOpen(!manageOpen)}
              >
                <Icon name="tune" />
                管理房间
              </button>
            )}
            {room.roomType === "activity" &&
              (participant ? (
                <button
                  className="room-action"
                  disabled={!live || room.registered || busy}
                  onClick={() => act("/registration", "PUT")}
                >
                  <Icon name={room.registered ? "event_available" : "event"} />
                  {room.registered
                    ? "已报名"
                    : live
                      ? "报名参与"
                      : "报名已结束"}{" "}
                  · {room.registrationCount}
                </button>
              ) : (
                !user &&
                live && (
                  <Link
                    className="room-action"
                    to="/account/login"
                    state={{ from: pathname }}
                  >
                    <Icon name="event" />
                    登录后报名
                  </Link>
                )
              ))}
          </div>
        </div>
      </header>
      {live && (
        <section hidden={!voiceOpen} className="room-voice">
          <div className="grid gap-4">
            <div className="room-person">
              <UserAvatar user={room.host} />
              <strong>{room.host.name}</strong>
              <span className="muted">主持麦</span>
              {room.speaker && (
                <>
                  <UserAvatar user={room.speaker} />
                  <strong>{room.speaker.name}</strong>
                  <span className="muted">嘉宾麦</span>
                </>
              )}
              <span className="muted">
                {t(
                  room.voiceEnabled ? "Exchange.voiceOn" : "Exchange.voiceOff",
                )}
              </span>
            </div>
            {room.voiceEnabled && (
              <>
                <Voice
                  roomId={room.id}
                  speakerId={room.speaker?.id}
                  userId={user?.id}
                  canSpeak={host || speaking}
                />
                {room.speaker && (
                  <p>{t("Exchange.speaker", { name: room.speaker.name })}</p>
                )}
                {!host &&
                  (participant ? (
                    <div>
                      <M3eButton
                        variant="outlined"
                        disabled={busy}
                        onClick={() =>
                          room.requested || speaking
                            ? act("/mic/" + user.id, "DELETE")
                            : act("/mic/request")
                        }
                      >
                        {t(
                          speaking
                            ? "Exchange.leave"
                            : room.requested
                              ? "Exchange.cancelRequest"
                              : "Exchange.request",
                        )}
                      </M3eButton>
                    </div>
                  ) : (
                    !user && login
                  ))}
              </>
            )}
            {host && (
              <>
                <div className="flex flex-wrap gap-2">
                  <M3eButton
                    variant="outlined"
                    disabled={busy}
                    onClick={() =>
                      act("", "PATCH", { voiceEnabled: !room.voiceEnabled })
                    }
                  >
                    {t(
                      room.voiceEnabled
                        ? "Exchange.disableVoice"
                        : "Exchange.enableVoice",
                    )}
                  </M3eButton>
                  {room.speaker && (
                    <M3eButton
                      variant="outlined"
                      disabled={busy}
                      onClick={() => act("/mic/" + room.speaker!.id, "DELETE")}
                    >
                      {t("Exchange.remove", { name: room.speaker.name })}
                    </M3eButton>
                  )}
                </div>
                {room.voiceEnabled && !!room.requests?.length && (
                  <section className="grid gap-2">
                    <h3 className="font-semibold">{t("Exchange.requests")}</h3>
                    {room.requests.map((person) => (
                      <div
                        key={person.id}
                        className="flex flex-wrap items-center gap-2"
                      >
                        <span>{person.name}</span>
                        <M3eButton
                          variant="tonal"
                          disabled={busy || !!room.speaker}
                          onClick={() => act("/mic/" + person.id + "/approve")}
                        >
                          {t("Exchange.approve")}
                        </M3eButton>
                        <M3eButton
                          variant="text"
                          disabled={busy}
                          onClick={() => act("/mic/" + person.id, "DELETE")}
                        >
                          {t("Exchange.reject")}
                        </M3eButton>
                      </div>
                    ))}
                  </section>
                )}
              </>
            )}
          </div>
        </section>
      )}
      {host && live && (
        <section className="room-settings" hidden={!manageOpen}>
          <div className="grid gap-4">
            <h2 className="text-lg font-semibold">{t("Exchange.manage")}</h2>
            <RoomMetadata
              key={
                room.id +
                ":" +
                room.roomType +
                ":" +
                JSON.stringify(room.association)
              }
              room={room}
              busy={busy}
              save={(data) => act("", "PATCH", data)}
            />
            <form
              className="grid gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                act("", "PATCH", {
                  durationMinutes: Number(
                    new FormData(e.currentTarget).get("durationMinutes"),
                  ),
                });
              }}
            >
              <Field
                key={room.durationMinutes}
                name="durationMinutes"
                type="number"
                required
                min={1}
                max={1440}
                defaultValue={room.durationMinutes}
                label={t("Exchange.duration")}
                hint={t("Exchange.durationHint")}
              />
              <div className="flex flex-wrap gap-2">
                <M3eButton type="submit" variant="tonal" disabled={busy}>
                  {t("Exchange.saveDuration")}
                </M3eButton>
                <M3eButton
                  type="button"
                  variant="outlined"
                  disabled={busy}
                  onClick={() => act("/end")}
                >
                  {t("Exchange.end")}
                </M3eButton>
              </div>
            </form>
          </div>
        </section>
      )}
      <ErrorNotice error={command.error} />
      <article className="room-post">
        <RoomContent body={room.body} media={room.media} />
      </article>
      <section className="room-thread grid gap-4">
        <h2 className="text-lg font-semibold">
          {t("Exchange.comments", { count: room.comments.length })}
        </h2>
        {participant ? (
          <form
            className="grid gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (comment.trim())
                command.mutate(
                  {
                    route: "/comments",
                    method: "POST",
                    data: { body: comment.trim() },
                  },
                  { onSuccess: () => setComment("") },
                );
            }}
          >
            <Field
              label={t("Exchange.writeComment")}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              maxLength={1000}
              required
            />
            <div>
              <M3eButton
                type="submit"
                variant="tonal"
                disabled={busy || !comment.trim()}
              >
                {t("Exchange.send")}
              </M3eButton>
            </div>
          </form>
        ) : !user ? (
          login
        ) : (
          <p className="muted">{t("Exchange.sameSchool")}</p>
        )}
        {room.comments.map((item) => (
          <article className="grid gap-1" key={item.id}>
            <div className="flex flex-wrap items-center gap-2">
              <strong>{item.author.name}</strong>
              <time className="muted text-sm" dateTime={item.createdAt}>
                {formatTime(item.createdAt)}
              </time>
              {host && (
                <M3eButton
                  variant="text"
                  disabled={busy}
                  onClick={() => act("/comments/" + item.id, "DELETE")}
                >
                  {t("Exchange.hide")}
                </M3eButton>
              )}
            </div>
            <p className="selectable-text whitespace-pre-wrap break-words">
              {item.body}
            </p>
          </article>
        ))}
      </section>
    </div>
  );
}

function RoomMetadata({
  room,
  busy,
  save,
}: {
  room: Details;
  busy: boolean;
  save: (data: unknown) => void;
}) {
  const [value, setValue] = useState<RoomSetup>({
    roomType: room.roomType,
    association: room.association,
  });
  return (
    <form
      className="grid gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        save(settingsPayload(value));
      }}
    >
      <RoomSettings value={value} onChange={setValue} excludeId={room.id} />
      <div>
        <M3eButton variant="tonal" type="submit" disabled={busy}>
          保存房间设置
        </M3eButton>
      </div>
    </form>
  );
}
