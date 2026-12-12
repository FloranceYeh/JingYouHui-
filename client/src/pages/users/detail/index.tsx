import { t } from "../../../i18n";
import { useQuery } from "@tanstack/react-query";
import { M3eButton } from "@m3e/react/button";
import { useAuth } from "../../../lib/store";
import {
  useNavigate,
  useLocation,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { get, useCommand } from "../../../lib/api";
import { PortfolioGallery } from "../../../components/PortfolioGallery";
import { UserAvatar } from "../../../components/UserAvatar";
import { ContactList } from "./ContactList";
import type { ProfilePortfolio, PublicUser } from "../../../lib/types";
import {
  ErrorNotice,
  Icon,
  Loading,
  PageTitle,
  Panel,
  Tags,
} from "../../../components/ui";

export function PublicUserPage() {
  const { userId } = useParams();
  const [search] = useSearchParams();
  const scope = search.get("scope") === "campus" ? "campus" : undefined;
  const viewer = useAuth((s) => s.user);
  const school = useAuth((s) => s.school);
  const navigate = useNavigate();
  const location = useLocation();
  const command = useCommand();
  const result = useQuery({
    queryKey: ["user", school?.id, viewer?.id, userId, scope],
    queryFn: () =>
      get<
        PublicUser & ProfilePortfolio & { popularity: number; liked: boolean }
      >("/users/" + userId, { scope }),
  });
  if (result.isPending) return <Loading />;
  if (!result.data) return <ErrorNotice error={result.error} />;
  const user = result.data;
  return (
    <div className="detail-page max-w-2xl">
      <PageTitle title={t("Account.publicProfileTitle")} />
      <Panel className="detail-card" variant="filled">
        <div className="flex items-center gap-4 sm:gap-5">
          <UserAvatar user={user} size="large" />
          <p className="selectable-text min-w-0 text-xl leading-snug font-semibold sm:text-2xl">
            {user.name}
          </p>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <strong>
            {t("Highlights.popularity", { count: user.popularity })}
          </strong>
          {viewer?.id !== user.id &&
            (!viewer || viewer.schoolId === user.schoolId) && (
              <M3eButton
                variant="tonal"
                aria-pressed={user.liked}
                disabled={command.isPending}
                onClick={() => {
                  if (!viewer) {
                    void navigate("/account/login", {
                      state: { from: location.pathname },
                    });
                    return;
                  }
                  command.mutate({
                    method: user.liked ? "DELETE" : "PUT",
                    path: "/highlights/people/" + user.id + "/like",
                  });
                }}
              >
                {t(user.liked ? "Highlights.unlike" : "Highlights.like")}
              </M3eButton>
            )}
        </div>
        <ErrorNotice error={command.error} />
        <dl className="border-outline-variant mt-4 grid gap-4 border-t pt-4 sm:grid-cols-2">
          <div>
            <dt className="muted text-sm">{t("School.label")}</dt>
            <dd className="selectable-text mt-1 font-medium">
              {user.school.name}
            </dd>
          </div>
          <div>
            <dt className="muted text-sm">{t("Account.college")}</dt>
            <dd className="selectable-text mt-1 font-medium">{user.college}</dd>
          </div>
          <div>
            <dt className="muted text-sm">{t("Account.major")}</dt>
            <dd className="selectable-text mt-1 font-medium">{user.major}</dd>
          </div>
          <div>
            <dt className="muted text-sm">{t("Account.grade")}</dt>
            <dd className="selectable-text mt-1 font-medium">{user.grade}</dd>
          </div>
        </dl>
      </Panel>
      {!!user.contactMethods?.length && (
        <ContactList key={user.id} contacts={user.contactMethods} />
      )}
      <Panel className="detail-card">
        <section>
          <h2 className="detail-heading mb-3 flex items-center gap-2">
            <span className="text-primary flex">
              <Icon name="interests" />
            </span>
            {t("Account.skillsTitle")}
          </h2>
          {user.skillTags?.length ? (
            <Tags values={user.skillTags} />
          ) : (
            <p className="muted text-sm">{t("Account.noSkills")}</p>
          )}
        </section>
      </Panel>
      {(
        [
          ["achievements", "emoji_events"],
          ["experience", "work_history"],
        ] as const
      ).map(([field, icon]) => {
        const images =
          user.portfolioImages?.filter((image) => image.section === field) ??
          [];
        return (
          <Panel key={field} className="detail-card">
            <section>
              <h2 className="detail-heading mb-3 flex items-center gap-2">
                <span className="text-primary flex">
                  <Icon name={icon} />
                </span>
                {t(`Account.${field}`)}
              </h2>
              {user[field] || images.length ? (
                <>
                  {field === "achievements" && (
                    <p className="muted mb-2 text-sm">
                      {t("Account.unverifiedPortfolio")}
                    </p>
                  )}
                  {user[field] && (
                    <p className="selectable-text mb-3 whitespace-pre-wrap [overflow-wrap:anywhere]">
                      {user[field]}
                    </p>
                  )}
                  <PortfolioGallery
                    owner={user}
                    section={field}
                    images={images}
                  />
                </>
              ) : (
                <p className="muted text-sm">{t("Account.portfolioEmpty")}</p>
              )}
            </section>
          </Panel>
        );
      })}
    </div>
  );
}
