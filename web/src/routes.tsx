import { isRouteErrorResponse, Link, Outlet, useNavigation, useRouteError } from "react-router";
import type { RouteObject } from "react-router";
import { ComparisonPage, loadComparison } from "./comparison-page";
import { loadGuides, StartPage } from "./start-page";

function Layout() {
  const loading = useNavigation().state === "loading";
  return (
    <>
      <header className="topbar">
        <Link to="/" className="product">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path className="ink-left" d="M2 2h14L8 22H2z" />
            <path className="ink-right" d="M16 2h6v20H8z" />
          </svg>
          EDI-identifier
        </Link>
      </header>
      <main aria-busy={loading}>
        <Outlet />
      </main>
    </>
  );
}

function Failure() {
  const error = useRouteError();
  const missing = isRouteErrorResponse(error) && error.status === 404;
  const reason = error instanceof Error ? error.message : "unexpected error";
  return (
    <section className="failure">
      <h1>{missing ? "This page does not exist" : "The data could not be loaded"}</h1>
      {!missing && <p>Reason: {reason}.</p>}
      <p>
        <Link to="/">Choose two guides</Link>
      </p>
    </section>
  );
}

export const routes: RouteObject[] = [
  {
    path: "/",
    Component: Layout,
    ErrorBoundary: Failure,
    HydrateFallback: () => null,
    children: [
      {
        ErrorBoundary: Failure,
        children: [
          { index: true, Component: StartPage, loader: loadGuides },
          { path: "compare", Component: ComparisonPage, loader: loadComparison },
        ],
      },
    ],
  },
];
