import { useId, useRef, useState } from "react";
import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { M3eButton } from "@m3e/react/button";
import { M3eFormField } from "@m3e/react/form-field";
import i18n, { t } from "../i18n";
import { api, get } from "../lib/api";
import { useAuth } from "../lib/store";
import { ErrorNotice, Icon, Loading } from "./ui";

import { UserAvatar } from "./UserAvatar";

type DiscussionProps = { target: "competitions" | "teams"; id: number };
interface CommentPage {
  items: {
    id: number;
    body: string;
    author: { id: number; name: string; avatar: string | null };
    createdAt: string;
  }[];
  nextBefore: number | null;
}

export function CardComments({
  name,
  ...props
}: DiscussionProps & { name: string }) {
  const [visited, setVisited] = useState(false);
  return (
    <details
      onToggle={(event) => {
        if (event.currentTarget.open) setVisited(true);
      }}
    >
      <summary
        className="text-primary w-fit cursor-pointer rounded text-sm font-medium"
        aria-label={t("Comments.for", { name })}
      >
        <span className="inline-flex items-center gap-1 align-middle">
          <Icon name="chat_bubble_outline" />
          {t("Comments.title")}
        </span>
      </summary>
      {visited && <CommentThread {...props} />}
    </details>
  );
}

export function CommentThread({ target, id }: DiscussionProps) {
  const schoolId = useAuth((state) => state.school?.id);
  const userId = useAuth((state) => state.user?.id);
  return (
    <Discussion
      key={[target, id, schoolId, userId].join("/")}
      target={target}
      id={id}
      schoolId={schoolId}
      userId={userId}
    />
  );
}

function Discussion({
  target,
  id,
  schoolId,
  userId,
}: DiscussionProps & { schoolId?: number; userId?: number }) {
  const fieldId = useId();
  const [draft, setDraft] = useState("");
  const path = "/" + target + "/" + id + "/comments";
  const queryKey = ["card-comments", schoolId, path];
  const cache = useQueryClient();
  const list = useInfiniteQuery({
    queryKey,
    queryFn: ({ pageParam }) => get<CommentPage>(path, { before: pageParam }),
    initialPageParam: undefined as number | undefined,
    getNextPageParam: (page) => page.nextBefore ?? undefined,
    staleTime: 0,
  });
  const post = useMutation({
    mutationFn: (body: string) => api.post(path, { body }),
    onSuccess: () => setDraft(""),
    onSettled: () => cache.invalidateQueries({ queryKey }),
  });
  if (list.isPending) return <Loading />;
  if (list.isError)
    return (
      <div className="mt-3">
        <ErrorNotice error={list.error} />
        <M3eButton variant="text" onClick={() => void list.refetch()}>
          {t("Comments.retry")}
        </M3eButton>
      </div>
    );
  return (
    <div className="mt-3 grid min-w-0 gap-3">
      {userId ? (
        <form
          className="grid gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (draft.trim() && !post.isPending) post.mutate(draft.trim());
          }}
        >
          <M3eFormField variant="outlined" className="w-full min-w-0">
            <label slot="label" htmlFor={fieldId}>
              {t("Comments.body")}
            </label>
            <textarea
              id={fieldId}
              rows={2}
              maxLength={500}
              value={draft}
              disabled={post.isPending}
              onChange={(event) => {
                if (!post.isIdle) post.reset();
                setDraft(event.target.value);
              }}
            />
            <span slot="hint">{t("Comments.hint")}</span>
          </M3eFormField>
          <div className="flex flex-wrap items-center gap-2">
            <M3eButton
              variant="tonal"
              type="submit"
              disabled={!draft.trim() || post.isPending}
            >
              {t(post.isPending ? "Comments.submitting" : "Comments.submit")}
            </M3eButton>
            <span role="status" className="muted text-sm">
              {post.isSuccess && t("Comments.submitted")}
            </span>
          </div>
          <ErrorNotice error={post.error} />
        </form>
      ) : (
        <Link
          className="text-primary w-fit text-sm font-medium hover:underline"
          to="/account/login"
          state={{ from: (target === "teams" ? "/teams/" : "/events/") + id }}
        >
          {t("Comments.login")}
        </Link>
      )}
      {list.data?.pages[0].items.length ? (
        <ul className="divide-outline-variant divide-y">
          {list.data.pages
            .flatMap((page) => page.items)
            .map((comment) => (
              <CommentRow
                key={comment.id}
                comment={comment}
                own={comment.author.id === userId}
                onDelete={async () => {
                  await api.delete(path + "/" + comment.id);
                  await cache.invalidateQueries({ queryKey });
                }}
              />
            ))}
        </ul>
      ) : (
        <p className="muted text-sm">{t("Comments.empty")}</p>
      )}
      {list.hasNextPage && (
        <M3eButton
          variant="text"
          disabled={list.isFetching}
          onClick={() => void list.fetchNextPage()}
        >
          {t("Comments.older")}
        </M3eButton>
      )}
    </div>
  );
}

function CommentRow({
  comment,
  own,
  onDelete,
}: {
  comment: CommentPage["items"][number];
  own: boolean;
  onDelete: () => Promise<void>;
}) {
  const bodyRef = useRef<HTMLParagraphElement>(null);
  const [feedback, setFeedback] = useState("");
  const remove = useMutation({ mutationFn: onDelete });
  async function copy() {
    try {
      await navigator.clipboard.writeText(comment.body);
      setFeedback(t("Comments.copied"));
    } catch {
      const selection = window.getSelection();
      if (selection && bodyRef.current) {
        const range = document.createRange();
        range.selectNodeContents(bodyRef.current);
        selection.removeAllRanges();
        selection.addRange(range);
      }
      setFeedback(t("Comments.manualCopy"));
    }
  }
  return (
    <li className="flex min-w-0 items-start gap-3 py-4">
      <UserAvatar user={comment.author} />
      <div className="grid min-w-0 flex-1 gap-1">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <span className="selectable-text text-sm font-semibold wrap-anywhere">
            {comment.author.name}
          </span>
          <time dateTime={comment.createdAt} className="muted text-xs">
            {new Date(comment.createdAt).toLocaleString(i18n.resolvedLanguage, {
              dateStyle: "short",
              timeStyle: "short",
            })}
          </time>
        </div>
        <p
          ref={bodyRef}
          className="selectable-text text-base leading-relaxed whitespace-pre-wrap wrap-anywhere"
        >
          {comment.body}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <M3eButton size="small" variant="text" onClick={() => void copy()}>
            <Icon name="content_copy" />
            <span>{t("Comments.copy")}</span>
          </M3eButton>
          {own && (
            <M3eButton
              size="small"
              variant="text"
              disabled={remove.isPending}
              onClick={() => {
                if (window.confirm(t("Comments.confirmDelete")))
                  remove.mutate();
              }}
            >
              <Icon name="delete_outline" />
              <span>{t("Comments.delete")}</span>
            </M3eButton>
          )}
          <span role="status" className="muted text-xs">
            {feedback}
          </span>
        </div>
        <ErrorNotice error={remove.error} />
      </div>
    </li>
  );
}
