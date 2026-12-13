import { isRouteErrorResponse, Link, useRouteError } from "react-router";
import type { RouteObject, ShouldRevalidateFunctionArgs } from "react-router";
import { Mark } from "./ui/mark";
import { Comparison, ComparisonProblem, loadComparison } from "./workspace/comparison";
import { WorkspaceHome } from "./workspace/home";
import { loadLibrary, Workspace } from "./workspace/workspace";

const pairOf = (url: URL) => [url.pathname, url.searchParams.get("left"), url.searchParams.get("right")].join(" ");

function reloadForNewPair({ currentUrl, nextUrl, defaultShouldRevalidate }: ShouldRevalidateFunctionArgs) {
  return currentUrl.href !== nextUrl.href && pairOf(currentUrl) === pairOf(nextUrl) ? false : defaultShouldRevalidate;
}

function reasonOf(error: unknown): string {
  if (isRouteErrorResponse(error)) return error.statusText || `status ${error.status}`;
  return error instanceof Error ? error.message : "unexpected error";
}

function ComparisonFailure() {
  return <ComparisonProblem reason={reasonOf(useRouteError())} />;
}

function Failure() {
  const error = useRouteError();
  const missing = !error || (isRouteErrorResponse(error) && error.status === 404);
  return (
    <div className="failure">
      <Mark size={28} />
      <h1>{missing ? "This page does not exist" : "The workspace could not be loaded"}</h1>
      {!missing && <p>Reason: {reasonOf(error)}. Check that the system is running, then reload the page.</p>}
      <p className="failure-links">
        <Link to="/workspace" className="button primary">
          Open the workspace
        </Link>
        <Link to="/" className="button ghost">
          About EDI-identifier
        </Link>
      </p>
    </div>
  );
}

export const routes: RouteObject[] = [
  {
    path: "/",
    lazy: async () => ({ Component: (await import("./site/site")).Site }),
    ErrorBoundary: Failure,
    HydrateFallback: () => null,
  },
  {
    id: "workspace",
    Component: Workspace,
    loader: loadLibrary,
    shouldRevalidate: reloadForNewPair,
    ErrorBoundary: Failure,
    HydrateFallback: () => null,
    children: [
      { path: "workspace", Component: WorkspaceHome },
      {
        path: "compare",
        Component: Comparison,
        loader: loadComparison,
        shouldRevalidate: reloadForNewPair,
        ErrorBoundary: ComparisonFailure,
      },
    ],
  },
  { path: "*", Component: Failure },
];
