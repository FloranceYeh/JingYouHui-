import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { M3eButton } from "@m3e/react/button";
import {
  ErrorNotice,
  Field,
  Go,
  Loading,
  Pager,
  Panel,
} from "../../../components/ui";
import { t } from "../../../i18n";
import { get, useCommand } from "../../../lib/api";
import { useAuth } from "../../../lib/store";
import { date, type Page } from "../../../lib/types";
type Comment = {
  id: number;
  body: string;
  createdAt: string;
  user: { id: number; name: string };
};
export function EventDiscussion({ id }: { id: number }) {
  const [search] = useSearchParams();
  const scope = search.get("scope") === "campus" ? "?scope=campus" : "";
  const [page, setPage] = useState(1);
  const user = useAuth((s) => s.user);
  const school = useAuth((s) => s.user?.schoolId ?? s.school?.id);
  const path = "/highlights/events/" + id + "/discussion";
  const result = useQuery({
    queryKey: ["discussion", school, id, page],
    queryFn: () => get<Page<Comment>>(path, { page }),
  });
  const send = useCommand();
  return (
    <Panel className="detail-card">
      <h2 className="detail-heading">{t("Highlights.discussion")}</h2>
      {user ? (
        <form
          className="mt-3 grid gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const body = String(new FormData(form).get("body") ?? "").trim();
            if (body)
              send.mutate(
                { path, data: { body } },
                {
                  onSuccess: () => {
                    form.reset();
                    setPage(1);
                  },
                },
              );
          }}
        >
          <Field
            name="body"
            required
            maxLength={1000}
            label={t("Highlights.comment")}
          />
          <div>
            <M3eButton type="submit" variant="tonal" disabled={send.isPending}>
              {t("Highlights.send")}
            </M3eButton>
          </div>
        </form>
      ) : (
        <div className="my-3">
          <Go to="/account/login" variant="outlined">
            {t("Highlights.loginDiscuss")}
          </Go>
        </div>
      )}
      <ErrorNotice error={result.error ?? send.error} />
      {result.isPending ? <Loading /> : null}
      {result.data?.total === 0 && (
        <p className="muted mt-3 text-sm">{t("Highlights.noComments")}</p>
      )}
      {result.data?.items.map((c) => (
        <article
          className="mt-4 border-t border-outline-variant pt-3"
          key={c.id}
        >
          <Link to={"/users/" + c.user.id + scope} className="font-semibold">
            {c.user.name}
          </Link>{" "}
          <time className="muted text-sm" dateTime={c.createdAt}>
            {date(c.createdAt)}
          </time>
          <p className="selectable-text mt-1 whitespace-pre-wrap wrap-anywhere">
            {c.body}
          </p>
        </article>
      ))}
      {result.data && (
        <Pager
          page={page}
          pageSize={result.data.pageSize}
          total={result.data.total}
          setPage={setPage}
        />
      )}
    </Panel>
  );
}
