import { DEFAULT_BRANCH_ID } from "@queueless/shared";
import { IconAlert, IconBriefcase, IconQueue, IconUser } from "../components/Icons";
import { useTheme } from "../lib/theme";

interface LandingViewProps {
  onNavigate: (view: "citizen" | "operator" | "board", queueId: string) => void;
}

export function LandingView({ onNavigate }: LandingViewProps) {
  useTheme();
  const demo = DEFAULT_BRANCH_ID;

  return (
    <div className="landing-view">
      <div className="landing-hero">
        <div className="hero-content">
          <h1 className="hero-title">QueueLess</h1>
          <p className="hero-subtitle">
            Walk-in queue for government and public service counters in Malaysia.
          </p>
          <p className="hero-description">
            Citizens scan a QR at the entrance, take a ticket for their service type, and follow
            live position and estimated wait on their phone. Counter staff call, recall, skip, or
            mark no-shows from a PIN-protected dashboard. A public board shows now serving at each
            counter.
          </p>

          <div className="hero-actions">
            <button className="btn-primary" onClick={() => onNavigate("citizen", demo)}>
              Get a ticket (demo)
            </button>
            <button className="btn-secondary" onClick={() => onNavigate("operator", demo)}>
              Staff dashboard
            </button>
            <button className="btn-secondary" onClick={() => onNavigate("board", demo)}>
              Public board
            </button>
          </div>

          <div className="hero-links">
            <div className="hero-links-row">
              <a href="/docs/guide" className="link">
                Guide
              </a>
              <span className="separator">•</span>
              <a href="/docs/development" className="link">
                Development
              </a>
              <span className="separator">•</span>
              <a href="/docs/about" className="link">
                About
              </a>
            </div>
          </div>
        </div>
      </div>

      <div className="features">
        <div className="feature-card">
          <div className="feature-icon">
            <IconUser size={28} />
          </div>
          <h3>Service types</h3>
          <p>Licence renewal, payments, and enquiries — each with its own ticket series (A012).</p>
        </div>

        <div className="feature-card">
          <div className="feature-icon">
            <IconQueue size={28} />
          </div>
          <h3>Live board</h3>
          <p>SSE updates for citizen phones and the hall display — no polling.</p>
        </div>

        <div className="feature-card">
          <div className="feature-icon">
            <IconAlert size={28} />
          </div>
          <h3>Privacy first</h3>
          <p>Optional display name; public board shows ticket numbers by default.</p>
        </div>

        <div className="feature-card">
          <div className="feature-icon">
            <IconBriefcase size={28} />
          </div>
          <h3>Counter ops</h3>
          <p>Call next, recall, mark served, and no-show per counter — branch PIN sign-in.</p>
        </div>
      </div>

      <div className="tech-stack">
        <h3>Built with</h3>
        <div className="tech-logos">
          <span>Cloudflare Workers</span>
          <span>•</span>
          <span>Durable Objects</span>
          <span>•</span>
          <span>SSE</span>
          <span>•</span>
          <span>React</span>
        </div>
      </div>
    </div>
  );
}
