import { Shell } from "../components/Shell";
import { useDocumentTitle, useI18n } from "../i18n";
import { Link } from "../lib/router";

export function NotFoundView() {
  const { t } = useI18n();
  useDocumentTitle("title.notFound");
  return (
    <Shell>
      <section className="panel center">
        <h1>{t("notFound.title")}</h1>
        <p className="muted">{t("notFound.body")}</p>
        <Link className="btn btn--primary" href="/">
          {t("notFound.home")}
        </Link>
      </section>
    </Shell>
  );
}
