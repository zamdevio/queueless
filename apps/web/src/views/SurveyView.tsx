import { Shell } from "../components/Shell";
import { Link } from "../lib/router";

/** Placeholder for the anonymous exit survey (plan outcome O5). The prototype does not collect answers. */
export function SurveyView() {
  return (
    <Shell>
      <section className="panel narrow center">
        <p className="eyebrow">Exit survey · Tinjauan</p>
        <h1>How was your visit?</h1>
        <p className="muted">
          In the pilot this link opens the centre's anonymous exit survey (no name, phone or ticket number asked). The
          prototype does not collect any answers.
        </p>
        <Link className="btn btn--primary" href="/">
          Back to start
        </Link>
      </section>
    </Shell>
  );
}
