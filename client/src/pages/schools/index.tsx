import { useState } from "react";
import { M3eButton } from "@m3e/react/button";
import { SchoolField } from "../../components/SchoolField";
import { Panel } from "../../components/ui";
import { t } from "../../i18n";
import { queryClient } from "../../lib/api";
import { useAuth } from "../../lib/store";
import { useLocation, useNavigate } from "react-router-dom";

export function SchoolPage() {
  const selected = useAuth((state) => state.school);
  const [school, setSchool] = useState(selected);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  function rememberSchool() {
    if (school && school.id !== selected?.id) {
      queryClient.clear();
      useAuth.getState().selectSchool(school);
    }
  }
  return (
    <main className="mx-auto grid min-h-dvh max-w-md content-center px-4">
      <Panel>
        <h1 className="mb-5 text-xl font-semibold">{t("School.choose")}</h1>
        <SchoolField value={school} onChange={setSchool} />
        <M3eButton
          className="mt-5"
          variant="filled"
          disabled={!school}
          onClick={() => {
            if (!school) return;
            rememberSchool();
            if (pathname.replace(/\/$/, "") === "/schools")
              navigate("/", { replace: true });
          }}
        >
          {t("School.enter")}
        </M3eButton>
        <div className="mt-3 flex flex-wrap gap-2">
          {[
            ["/account/login", "App.login"],
            ["/account/register", "Account.createAccount"],
          ].map(([to, label]) => (
            <M3eButton
              key={to}
              variant="text"
              onClick={() => {
                rememberSchool();
                navigate(to);
              }}
            >
              {t(label)}
            </M3eButton>
          ))}
        </div>
      </Panel>
    </main>
  );
}
