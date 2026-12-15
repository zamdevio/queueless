import { DEMO_BRANCH, getBranch, isBranchId } from "@queueless/core";
import { usePath } from "./lib/router";
import { BoardView } from "./views/BoardView";
import { CounterView } from "./views/CounterView";
import { HomeView } from "./views/HomeView";
import { JoinView } from "./views/JoinView";
import { KioskView } from "./views/KioskView";
import { NotFoundView } from "./views/NotFoundView";
import { PrivacyView } from "./views/PrivacyView";
import { SurveyView } from "./views/SurveyView";
import { TicketView } from "./views/TicketView";

export function App() {
  const path = usePath();
  if (path === "/") return <HomeView branch={DEMO_BRANCH} />;
  if (path === "/privacy") return <PrivacyView />;
  if (path === "/survey") return <SurveyView />;

  const m = path.match(/^\/b\/([^/]+)(?:\/(ticket|counter|board|kiosk))?$/);
  const branch = m && isBranchId(m[1]) ? getBranch(m[1]) : undefined;
  if (!m || !branch) return <NotFoundView />;
  switch (m[2]) {
    case "ticket":
      return <TicketView branch={branch} />;
    case "counter":
      return <CounterView branch={branch} />;
    case "board":
      return <BoardView branch={branch} />;
    case "kiosk":
      return <KioskView branch={branch} />;
    default:
      return <JoinView branch={branch} />;
  }
}
