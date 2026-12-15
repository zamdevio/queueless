import { Shell } from "../components/Shell";
import { Link } from "../lib/router";

export function NotFoundView() {
  return (
    <Shell>
      <section className="panel center">
        <h1>Page not found</h1>
        <p className="muted">That branch or page does not exist.</p>
        <Link className="btn btn--primary" href="/">
          Go home
        </Link>
      </section>
    </Shell>
  );
}
