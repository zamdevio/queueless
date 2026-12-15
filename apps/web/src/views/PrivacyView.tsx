import { Shell } from "../components/Shell";

export function PrivacyView() {
  return (
    <Shell>
      <article className="panel prose">
        <p className="eyebrow">Privacy & security</p>
        <h1>What QueueLess knows about you</h1>
        <p className="lead">
          As little as we could make it. We built this so a queue can run without knowing who is in it.
        </p>
        <h2>What we never collect</h2>
        <ul className="checks">
          <li>No name, IC/passport number, phone number, email or account.</li>
          <li>No location, device ID, browser fingerprint or analytics trackers.</li>
          <li>No IP addresses stored or logged.</li>
        </ul>
        <h2>What the server does see</h2>
        <ul>
          <li>
            <b>Queue state:</b> ticket numbers (like A012), which service they are for, and when each was joined, called
            and finished. That is what makes the queue and the wait estimate work.
          </li>
          <li>
            <b>A one-way fingerprint of your ticket code.</b> Your phone holds a random 256-bit code. The server keeps
            only its SHA-256 hash, so it can check the code without storing it.
          </li>
          <li>
            <b>Your IP address, briefly.</b> Every internet request carries one. It is turned into a keyed hash that
            changes every day, used only to stop flooding, and never written to disk.
          </li>
        </ul>
        <h2>How long anything is kept</h2>
        <p>
          All tickets for a branch are deleted automatically at midnight (Malaysia time). Abuse counters last minutes.
        </p>
        <h2>Counter staff</h2>
        <p>
          Staff sign in with a branch PIN. The PIN is stored only as a salted PBKDF2 hash, and sessions expire after two
          hours.
        </p>
        <p className="muted small">
          This is a student project demo and is not affiliated with any government agency. Full technical detail is in
          the project's docs/privacy-and-security.md.
        </p>
      </article>
    </Shell>
  );
}
