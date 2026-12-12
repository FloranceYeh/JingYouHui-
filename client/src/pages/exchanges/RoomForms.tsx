import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Empty,
  ErrorNotice,
  Field,
  Go,
  Loading,
  Pager,
  PageTitle,
  Icon,
} from "../../components/ui";
import { get } from "../../lib/api";
import { useAuth } from "../../lib/store";
import { t } from "../../i18n";
import type { Page } from "../../lib/types";
import { formatTime, type Room } from "./types";
import { RoomCover } from "./RoomCover";
import "./room.css";
export { CreateRoom } from "./CreateRoom";

export function RoomList() {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const school = useAuth((s) => s.school?.id);
  const user = useAuth((s) => s.user);
  const result = useQuery({
    queryKey: ["exchanges", school, user?.id, status, q.trim(), page],
    queryFn: () =>
      get<Page<Room>>("/exchanges", {
        q: q.trim(),
        status: status || undefined,
        page,
      }),
    refetchInterval: 5000,
  });
  return (
    <div className="room-lobby">
      <PageTitle title="交流会" />
      <div className="section-title">
        <h2>本校交流会</h2>
        <Go to="/exchanges/create" icon="edit">
          发起交流会
        </Go>
      </div>
      <div className="room-list-tools">
        <div className="room-tabs" aria-label="房间状态">
          {[
            ["", "全部"],
            ["live", "进行中"],
            ["archived", "已归档"],
          ].map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={status === value}
              onClick={() => {
                setStatus(value);
                setPage(1);
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="room-search">
          <Field
            label="搜索房间、赛事或活动"
            type="search"
            value={q}
            maxLength={100}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
          />
        </div>
      </div>
      <ErrorNotice error={result.error} />
      {result.isPending && <Loading />}
      {!result.isPending && result.data?.total === 0 && (
        <Empty title={t("Exchange.empty")} icon="forum" />
      )}
      <div className="room-grid">
        {result.data?.items.map((room) => (
          <Link
            className="room-card"
            to={"/exchanges/" + room.id}
            key={room.id}
          >
            <RoomCover room={room} />
            <div className="room-card-copy">
              <div className="room-meta">
                <Icon
                  name={
                    room.roomType === "activity" ? "event_available" : "forum"
                  }
                />
                {room.roomType === "activity" ? "活动" : "自由交流"}
                {room.association?.label && (
                  <span>· {room.association.label}</span>
                )}
              </div>
              <h3>{room.title}</h3>
              <div className="room-meta">
                <Icon name="person" />
                {room.host.name}
                <time>{formatTime(room.createdAt)}</time>
              </div>
            </div>
          </Link>
        ))}
      </div>
      {result.data && (
        <Pager
          page={page}
          setPage={setPage}
          pageSize={result.data.pageSize}
          total={result.data.total}
        />
      )}
    </div>
  );
}
