import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { get } from "../../lib/api";
import { useAuth } from "../../lib/store";
import { ErrorNotice } from "../../components/ui";
import type { Association, RoomSetup } from "./types";
import "./editor.css";
export type { Association, RoomSetup } from "./types";

export const initialSetup: RoomSetup = {
  roomType: "free",
  association: { type: "none", id: null, label: "" },
};

export function settingsPayload({ roomType, association }: RoomSetup) {
  return {
    roomType,
    associationType: association.type,
    ...(association.type === "custom"
      ? { associationLabel: association.label.trim() }
      : {}),
    ...(association.type === "competition" || association.type === "activity"
      ? { associationId: association.id }
      : {}),
  };
}

export function RoomSettings({
  value,
  onChange,
  excludeId,
}: {
  value: RoomSetup;
  onChange: (value: RoomSetup) => void;
  excludeId?: number;
}) {
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const school = useAuth((s) => s.school?.id);
  const uid = useAuth((s) => s.user?.id);
  const results = useQuery({
    queryKey: ["exchange-associations", school, uid, excludeId, query.trim()],
    enabled: searching,
    queryFn: () =>
      get<{ items: Association[] }>("/exchanges/associations", {
        q: query.trim(),
        excludeId,
      }),
  });
  function choose(association: Association) {
    onChange({ ...value, association });
    setSearching(false);
    setQuery("");
  }
  const mode = searching
    ? "linked"
    : value.association.type === "custom"
      ? "custom"
      : value.association.type === "none"
        ? "none"
        : "linked";
  return (
    <div className="ex-setup">
      <label>
        交流形式
        <select
          name="roomType"
          value={value.roomType}
          onChange={(e) =>
            onChange({
              ...value,
              roomType: e.target.value as RoomSetup["roomType"],
            })
          }
        >
          <option value="free">自由交流</option>
          <option value="activity">活动交流</option>
        </select>
      </label>
      <label>
        关联内容
        <select
          name="associationType"
          value={mode}
          onChange={(e) => {
            if (e.target.value === "linked") {
              setSearching(true);
              return;
            }
            choose({
              type: e.target.value === "custom" ? "custom" : "none",
              id: null,
              label: "",
            });
          }}
        >
          <option value="none">无关联</option>
          <option value="linked">选择本校赛事或活动</option>
          <option value="custom">自定义关联</option>
        </select>
      </label>
      {mode === "custom" && (
        <label className="ex-wide">
          关联名称
          <input
            name="associationLabel"
            maxLength={120}
            required
            pattern=".*\S.*"
            value={value.association.label}
            onChange={(e) =>
              onChange({
                ...value,
                association: {
                  type: "custom",
                  id: null,
                  label: e.target.value,
                },
              })
            }
          />
        </label>
      )}
      {mode === "linked" && (
        <div className="ex-wide">
          {searching ? (
            <>
              <label>
                搜索赛事或活动
                <input
                  type="search"
                  value={query}
                  maxLength={100}
                  ref={(input) => {
                    input?.setCustomValidity(
                      "请先选择一项赛事或活动，或取消选择。",
                    );
                  }}
                  placeholder="输入名称"
                  onChange={(e) => setQuery(e.target.value)}
                />
              </label>
              <div className="ex-results">
                {results.data?.items.map((item) => (
                  <button
                    key={item.type + "-" + item.id}
                    type="button"
                    onClick={() => choose(item)}
                  >
                    <span>{item.type === "competition" ? "赛事" : "活动"}</span>
                    {item.label}
                  </button>
                ))}
              </div>
              {results.isPending && <p>正在查找…</p>}
              {results.data?.items.length === 0 && <p>没有找到匹配项</p>}
              <ErrorNotice error={results.error} />
              <button
                type="button"
                className="ex-text-link"
                onClick={() => setSearching(false)}
              >
                取消选择
              </button>
            </>
          ) : (
            <div>
              {value.association.label}{" "}
              <button
                type="button"
                className="ex-text-link"
                onClick={() => setSearching(true)}
              >
                重新选择
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
