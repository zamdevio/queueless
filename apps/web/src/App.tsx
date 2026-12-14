import { DEFAULT_BRANCH_ID } from "@queueless/shared";
import { useEffect, useState } from "react";
import { Sidebar } from "./components/Sidebar";
import { AuthProvider } from "./lib/auth";
import { PwaProvider } from "./lib/pwa";
import { BoardView } from "./views/BoardView";
import { CitizenView } from "./views/CitizenView";
import { DocsView } from "./views/DocsView";
import { LandingView } from "./views/LandingView";
import { OperatorView } from "./views/OperatorView";

type View = "landing" | "citizen" | "operator" | "docs" | "board";
type DocsPage = "guide" | "development" | "about";

function parseLocation(): { view: View; queueId: string; docsPage: DocsPage } {
  const path = window.location.pathname.replace(/\/+$/, "") || "/";
  const citizen = path.match(/^\/citizen\/([^/]+)$/) || path.match(/^\/student\/([^/]+)$/);
  const operator = path.match(/^\/operator\/([^/]+)$/);
  const docs = path.match(/^\/docs\/(guide|development|about)$/);
  const board = path.match(/^\/board\/([^/]+)$/);
  if (citizen) return { view: "citizen", queueId: citizen[1], docsPage: "guide" };
  if (operator) return { view: "operator", queueId: operator[1], docsPage: "guide" };
  if (board) return { view: "board", queueId: board[1], docsPage: "guide" };
  if (docs) return { view: "docs", queueId: DEFAULT_BRANCH_ID, docsPage: docs[1] as DocsPage };
  return { view: "landing", queueId: DEFAULT_BRANCH_ID, docsPage: "guide" };
}

function AppContent() {
  const [{ view, queueId, docsPage }, setLocation] = useState(parseLocation);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  useEffect(() => {
    const onPop = () => setLocation(parseLocation());
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  function navigateTo(nextView: View, nextQueueId: string, nextDocsPage: DocsPage = "guide") {
    let path = "/";
    if (nextView === "citizen") path = `/citizen/${nextQueueId}`;
    else if (nextView === "operator") path = `/operator/${nextQueueId}`;
    else if (nextView === "board") path = `/board/${nextQueueId}`;
    else if (nextView === "docs") path = `/docs/${nextDocsPage}`;
    window.history.pushState(null, "", path);
    setLocation({ view: nextView, queueId: nextQueueId, docsPage: nextDocsPage });
  }

  return (
    <div className={`app-shell ${sidebarCollapsed ? "shell-collapsed" : ""}`}>
      <Sidebar
        currentView={view}
        docsPage={view === "docs" ? docsPage : undefined}
        queueId={queueId}
        onNavigate={navigateTo}
        onCollapsedChange={setSidebarCollapsed}
      />
      <main className="main-content">
        {view === "landing" && <LandingView onNavigate={navigateTo} />}
        {view === "citizen" && <CitizenView queueId={queueId} />}
        {view === "operator" && <OperatorView queueId={queueId} />}
        {view === "board" && <BoardView queueId={queueId} />}
        {view === "docs" && <DocsView page={docsPage} />}
      </main>
    </div>
  );
}

export function App() {
  return (
    <PwaProvider>
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </PwaProvider>
  );
}
