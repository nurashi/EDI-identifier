import { isRouteErrorResponse, Link, Outlet, useNavigation, useRouteError } from "react-router";
import type { RouteObject } from "react-router";
import { ComparisonPage, loadComparison } from "./comparison-page";
import { GuidesPage, importAction, loadGuides } from "./guides-page";

function Layout() {
  const loading = useNavigation().state === "loading";
  return (
    <>
      <header className="topbar">
        <Link to="/" className="product">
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
        <Link to="/">Back to the guides</Link>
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
          { index: true, Component: GuidesPage, loader: loadGuides, action: importAction },
          { path: "compare", Component: ComparisonPage, loader: loadComparison },
        ],
      },
    ],
  },
];
