import type { BranchConfig } from "@queueless/core";
import { Shell } from "../components/Shell";
import { useDocumentTitle, useI18n } from "../i18n";
import { Link } from "../lib/router";

export function HomeView({ branch }: { branch: BranchConfig }) {
  const { t, branchName } = useI18n();
  useDocumentTitle("title.home");
  const base = `/b/${branch.id}`;
  const lead = t("home.lead", { ticket: "\u0000" }).split("\u0000");
  return (
    <Shell>
      <div className="home-top">
        <section className="hero">
          <p className="eyebrow">{t("home.eyebrow")}</p>
          <h1>{t("home.title")}</h1>
          <p className="lead">
            {lead[0]}
            <b>A012</b>
            {lead[1]}
          </p>
          <div className="hero__actions">
            <Link className="btn btn--primary btn--lg" href={base}>
              {t("home.getTicket")}
            </Link>
            <Link className="btn btn--ghost btn--lg" href={`${base}/board`}>
              {t("home.openBoard")}
            </Link>
          </div>
          <p className="muted small">{t("home.demo", { branch: branchName(branch.id, branch.name) })}</p>
        </section>
        <section className="panel privacy-strip" aria-label={t("home.privacyLabel")}>
          <h2>{t("home.privacyTitle")}</h2>
          <ul className="checks">
            <li>{t("home.privacy1")}</li>
            <li>{t("home.privacy2")}</li>
            <li>{t("home.privacy3")}</li>
            <li>{t("home.privacy4")}</li>
          </ul>
          <Link href="/privacy">{t("home.privacyLink")}</Link>
        </section>
      </div>

      <section className="roles" aria-label={t("home.rolesLabel")}>
        <Link className="role" href={base}>
          <span className="role__tag">{t("home.citizens")}</span>
          <h2>{t("home.joinTrack")}</h2>
          <p>{t("home.joinTrackBody")}</p>
        </Link>
        <Link className="role" href={`${base}/counter`}>
          <span className="role__tag">{t("home.staff")}</span>
          <h2>{t("home.callServe")}</h2>
          <p>{t("home.callServeBody")}</p>
        </Link>
        <Link className="role" href={`${base}/board`}>
          <span className="role__tag">{t("home.hall")}</span>
          <h2>{t("home.board")}</h2>
          <p>{t("home.boardBody")}</p>
        </Link>
      </section>
    </Shell>
  );
}
