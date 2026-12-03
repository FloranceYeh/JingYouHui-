import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { M3eButton } from "@m3e/react/button";
import { EventCard } from "../../../components/cards";
import {
  Empty,
  ErrorNotice,
  Go,
  Loading,
  PageTitle,
  Pager,
  Panel,
} from "../../../components/ui";
import { get, useCommand } from "../../../lib/api";
import { useAuth } from "../../../lib/store";
import type { Competition, Page } from "../../../lib/types";
import { t } from "../../../i18n";

type FollowedEvent = Competition | { id: number; name: null };

export function FollowingPage() {
  const userId = useAuth((state) => state.user?.id);
  const schoolId = useAuth((state) => state.school?.id);
  const [page, setPage] = useState(1);
  const command = useCommand();
  const result = useQuery({
    queryKey: ["following", userId, schoolId, page],
    queryFn: () =>
      get<Page<FollowedEvent>>("/competitions/following", { page }),
  });
  const data = result.data;
  useEffect(() => {
    if (data && !data.items.length && page > 1)
      setPage(Math.max(1, Math.ceil(data.total / data.pageSize)));
  }, [data, page]);
  return (
    <div>
      <PageTitle title={t("Account.following")} />
      <ErrorNotice error={result.error || command.error} />
      {result.isPending ? (
        <Loading />
      ) : (
        data &&
        (data.total ? (
          <>
            <div className="grid gap-(--content-gap) md:grid-cols-2 xl:grid-cols-3">
              {data.items.map((event) =>
                event.name !== null ? (
                  <EventCard key={event.id} event={event} />
                ) : (
                  <Panel key={event.id}>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h2 className="selectable-text min-w-0 text-lg font-semibold wrap-anywhere">
                        {t("Account.hiddenFollow", { id: event.id })}
                      </h2>
                      <M3eButton
                        variant="outlined"
                        disabled={command.isPending}
                        onClick={() =>
                          command.mutate({
                            path: "/competitions/" + event.id + "/follow",
                            method: "DELETE",
                          })
                        }
                      >
                        {t("Account.unfollow")}
                      </M3eButton>
                    </div>
                  </Panel>
                ),
              )}
            </div>
            <Pager
              page={page}
              pageSize={data.pageSize}
              total={data.total}
              setPage={setPage}
            />
          </>
        ) : (
          <Empty title={t("Account.noFollows")} icon="notifications_none">
            <Go to="/events" variant="text">
              {t("Discover.browseEvents")}
            </Go>
          </Empty>
        ))
      )}
    </div>
  );
}
