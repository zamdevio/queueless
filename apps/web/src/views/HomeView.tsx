import type { BranchConfig } from "@queueless/core";
import { Shell } from "../components/Shell";
import { Link } from "../lib/router";

export function HomeView({ branch }: { branch: BranchConfig }) {
  const base = `/b/${branch.id}`;
  return (
    <Shell>
      <div className="home-top">
        <section className="hero">
          <p className="eyebrow">Walk-in queues for public service counters</p>
          <h1>Take a number from your phone. Wait anywhere.</h1>
          <p className="lead">
            Scan the QR code at the entrance, pick your service and get a ticket like <b>A012</b>. Your place in line,
            the number being served and your estimated wait update live, and your phone tells you which counter to go
            to.
          </p>
          <div className="hero__actions">
            <Link className="btn btn--primary btn--lg" href={base}>
              Get a ticket
            </Link>
            <Link className="btn btn--ghost btn--lg" href={`${base}/board`}>
              Open display board
            </Link>
          </div>
          <p className="muted small">Demo branch: {branch.name}. Not affiliated with any government agency.</p>
        </section>
        <section className="panel privacy-strip" aria-label="Privacy">
          <h2>Privacy by design</h2>
          <ul className="checks">
            <li>We never ask for your name, IC number or phone number.</li>
            <li>Your ticket is a random code kept only on your phone.</li>
            <li>IP addresses are never stored; abuse limits use a daily-rotating one-way hash.</li>
            <li>Every ticket for the day is deleted automatically at midnight.</li>
          </ul>
          <Link href="/privacy">What the server can and can't see →</Link>
        </section>
      </div>

      <section className="roles" aria-label="Who uses QueueLess">
        <Link className="role" href={base}>
          <span className="role__tag">Citizens</span>
          <h2>Join and track</h2>
          <p>No app, no sign-up. Choose licence renewal, payments or enquiries and watch your position live.</p>
        </Link>
        <Link className="role" href={`${base}/counter`}>
          <span className="role__tag">Counter staff</span>
          <h2>Call, recall, serve</h2>
          <p>PIN-protected dashboard per counter. Double taps are safe: nobody gets skipped by accident.</p>
        </Link>
        <Link className="role" href={`${base}/board`}>
          <span className="role__tag">Waiting hall</span>
          <h2>Display board</h2>
          <p>Large, high-contrast now-serving numbers for every counter, with a QR code to join.</p>
        </Link>
      </section>
    </Shell>
  );
}
