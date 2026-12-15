import { Shell } from "../components/Shell";
import { useDocumentTitle, useI18n } from "../i18n";

export function PrivacyView() {
  const { t } = useI18n();
  useDocumentTitle("title.privacy");
  return (
    <Shell>
      <article className="panel prose">
        <p className="eyebrow">{t("privacy.eyebrow")}</p>
        <h1>{t("privacy.title")}</h1>
        <p className="lead">{t("privacy.lead")}</p>
        <h2>{t("privacy.neverTitle")}</h2>
        <ul className="checks">
          <li>{t("privacy.never1")}</li>
          <li>{t("privacy.never2")}</li>
          <li>{t("privacy.never3")}</li>
        </ul>
        <h2>{t("privacy.seesTitle")}</h2>
        <ul>
          <li>
            <b>{t("privacy.seesQueueLabel")}</b> {t("privacy.seesQueue")}
          </li>
          <li>
            <b>{t("privacy.seesHashLabel")}</b> {t("privacy.seesHash")}
          </li>
          <li>
            <b>{t("privacy.seesIpLabel")}</b> {t("privacy.seesIp")}
          </li>
        </ul>
        <h2>{t("privacy.retentionTitle")}</h2>
        <p>{t("privacy.retention")}</p>
        <h2>{t("privacy.staffTitle")}</h2>
        <p>{t("privacy.staff")}</p>
        <p className="muted small">{t("privacy.note")}</p>
      </article>
    </Shell>
  );
}
