import { Shell } from "../components/Shell";
import { useDocumentTitle, useI18n } from "../i18n";
import { Link } from "../lib/router";

/** Placeholder for the anonymous exit survey (plan outcome O5). The prototype does not collect answers. */
export function SurveyView() {
  const { t } = useI18n();
  useDocumentTitle("title.survey");
  return (
    <Shell>
      <section className="panel narrow center">
        <p className="eyebrow">{t("survey.eyebrow")}</p>
        <h1>{t("survey.title")}</h1>
        <p className="muted">{t("survey.body")}</p>
        <Link className="btn btn--primary" href="/">
          {t("survey.back")}
        </Link>
      </section>
    </Shell>
  );
}
