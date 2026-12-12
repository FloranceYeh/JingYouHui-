import { useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { get } from "../../../lib/api";
import type { Page } from "../../../lib/types";
import { t } from "../../../i18n";
import {
  Empty,
  ErrorNotice,
  Field,
  Loading,
  PageTitle,
  Pager,
} from "../../../components/ui";

export function Directory<T>({
  path,
  title,
  searchLabel,
  children,
}: {
  path: string;
  title: string;
  searchLabel: string;
  children: (item: T) => ReactNode;
}) {
  const [keyword, setKeyword] = useState("");
  const [page, setPage] = useState(1);
  const result = useQuery({
    queryKey: ["admin", path, page, keyword],
    queryFn: () => get<Page<T>>(path, { page, keyword }),
  });
  return (
    <div className="mx-auto grid max-w-4xl gap-4">
      <PageTitle title={title} />
      <Field
        type="search"
        label={searchLabel}
        value={keyword}
        maxLength={100}
        onChange={(e) => {
          setKeyword(e.target.value);
          setPage(1);
        }}
      />
      <ErrorNotice error={result.error} />
      {result.isPending ? (
        <Loading />
      ) : (
        result.data && (
          <>
            {result.data.items.length ? (
              result.data.items.map(children)
            ) : (
              <Empty title={t("Admin.empty")} />
            )}
            <Pager
              total={result.data.total}
              pageSize={result.data.pageSize}
              page={page}
              setPage={setPage}
            />
          </>
        )
      )}
    </div>
  );
}
