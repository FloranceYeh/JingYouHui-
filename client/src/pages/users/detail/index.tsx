import { t } from "../../../i18n";
import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import { useAuth } from "../../../lib/store";
import { get } from "../../../lib/api";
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
  const schoolId = useAuth((state) => state.school?.id);
  const result = useQuery({
    queryKey: ["user", userId, schoolId],
    queryFn: () => get<PublicUser & ProfilePortfolio>("/users/" + userId),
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
