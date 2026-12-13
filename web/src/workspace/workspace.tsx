import { ArrowUpRight, GitCompareArrows, Keyboard, Moon, PanelLeft, Search, Sun, Upload } from "lucide-react";
import { createContext, useCallback, useContext, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { Link, NavLink, Outlet, useLoaderData, useLocation, useNavigate, useRevalidator } from "react-router";
import { comparisonPath, listGuides } from "../api";
import type { GuideVersion } from "../api";
import { isApple, modKey, useHotkeys } from "../keys";
import { partnersOf, roleLabel, versionLabel, year } from "../library";
import { useTheme } from "../theme";
import { Mark } from "../ui/mark";
import { CommandPalette } from "./palette";
import type { Command } from "./palette";
import { ShortcutHelp } from "./help";
import { ImportDialog } from "./import-dialog";

export const loadLibrary = () => listGuides();

type Overlay = "palette" | "import" | "help";

type WorkspaceContext = {
  guides: GuideVersion[];
  open: (overlay: Overlay) => void;
  setCommands: (commands: Command[]) => void;
  toggleMenu: () => void;
};

const Context = createContext<WorkspaceContext | null>(null);

export function useWorkspace(): WorkspaceContext {
  return useContext(Context)!;
}

function pairCommands(guides: GuideVersion[], go: (path: string) => void): Command[] {
  const label = (version: GuideVersion) => `${version.guide.partner} ${year(version)}`;
  return guides.flatMap((left, i) =>
    guides.slice(i + 1).map((right) => ({
      id: `pair-${left.guide.id}-${right.guide.id}`,
      group: "Compare",
      label: `${label(left)} ↔ ${label(right)}`,
      keywords: "compare open",
      icon: GitCompareArrows,
      run: () => go(comparisonPath(left.guide.id, right.guide.id)),
    })),
  );
}

export function Workspace() {
  const guides = useLoaderData<typeof loadLibrary>();
  const navigate = useNavigate();
  const location = useLocation();
  const query = new URLSearchParams(location.search);
  const { revalidate } = useRevalidator();
  const [overlay, setOverlay] = useState<Overlay | null>(null);
  const [viewCommands, setViewCommands] = useState<Command[]>([]);
  const [menu, setMenu] = useState(false);
  const [theme, toggleTheme] = useTheme();
  const close = useCallback(() => setOverlay(null), []);

  useHotkeys({
    "mod+k": () => setOverlay("palette"),
    "?": () => setOverlay("help"),
  });

  const commands = useMemo<Command[]>(
    () => [
      ...viewCommands,
      ...pairCommands(guides, (path) => navigate(path)),
      {
        id: "import",
        group: "Library",
        label: "Import a guide",
        keywords: "add upload pdf",
        icon: Upload,
        run: () => setOverlay("import"),
      },
      {
        id: "theme",
        group: "Preferences",
        label: theme === "dark" ? "Switch to the light theme" : "Switch to the dark theme",
        keywords: "appearance colour color mode",
        icon: theme === "dark" ? Sun : Moon,
        run: toggleTheme,
      },
      { id: "help", group: "Preferences", label: "Keyboard shortcuts", icon: Keyboard, run: () => setOverlay("help") },
      {
        id: "site",
        group: "Preferences",
        label: "About EDI-identifier",
        keywords: "site home",
        icon: ArrowUpRight,
        run: () => navigate("/"),
      },
    ],
    [viewCommands, guides, navigate, theme, toggleTheme],
  );

  const context = useMemo<WorkspaceContext>(
    () => ({ guides, open: setOverlay, setCommands: setViewCommands, toggleMenu: () => setMenu((shown) => !shown) }),
    [guides],
  );

  const imported = async (version: GuideVersion) => {
    setOverlay(null);
    await revalidate();
    navigate(`/workspace?left=${encodeURIComponent(version.guide.id)}`);
  };

  return (
    <Context value={context}>
      <div className="workspace" data-menu={menu || undefined}>
        <Sidebar
          guides={guides}
          left={query.get("left")}
          right={query.get("right")}
          comparing={location.pathname === "/compare" || location.pathname === "/workspace"}
          theme={theme}
          onTheme={toggleTheme}
          onOpen={setOverlay}
          onNavigate={() => setMenu(false)}
        />
        <button
          type="button"
          className="menu-scrim"
          aria-label="Close the sidebar"
          tabIndex={-1}
          onClick={() => setMenu(false)}
        />
        <main className="main">
          <Outlet />
        </main>
      </div>
      {overlay === "palette" && <CommandPalette commands={commands} onClose={close} />}
      {overlay === "import" && <ImportDialog onClose={close} onImported={imported} />}
      {overlay === "help" && <ShortcutHelp onClose={close} />}
    </Context>
  );
}

type SidebarProps = {
  guides: GuideVersion[];
  left: string | null;
  right: string | null;
  comparing: boolean;
  theme: "light" | "dark";
  onTheme: () => void;
  onOpen: (overlay: Overlay) => void;
  onNavigate: () => void;
};

export function Sidebar({ guides, left, right, comparing, theme, onTheme, onOpen, onNavigate }: SidebarProps) {
  const ThemeIcon = theme === "dark" ? Sun : Moon;

  return (
    <aside className="sidebar" aria-label="Workspace">
      <div className="sidebar-head">
        <Link to="/" className="brand" onClick={onNavigate}>
          <Mark size={18} />
          <span>EDI-identifier</span>
        </Link>
      </div>
      <button type="button" className="sidebar-search" onClick={() => onOpen("palette")}>
        <Search size={14} aria-hidden="true" />
        <span>Search or jump to</span>
        <span className="sidebar-search-keys" aria-label={isApple() ? "Command K" : "Control K"}>
          <kbd>{modKey()}</kbd>
          <kbd>K</kbd>
        </span>
      </button>
      <nav className="sidebar-nav" aria-label="Sections">
        <NavLink to="/workspace" className={() => (comparing ? "nav-item active" : "nav-item")} onClick={onNavigate}>
          <GitCompareArrows size={15} aria-hidden="true" />
          Compare
        </NavLink>
        <button type="button" className="nav-item" onClick={() => onOpen("import")}>
          <Upload size={15} aria-hidden="true" />
          Import a guide
        </button>
      </nav>
      <section className="library" aria-labelledby="library-title">
        <h2 id="library-title" className="sidebar-label">
          Library <span className="count">{guides.length}</span>
        </h2>
        {guides.length === 0 && <p className="library-empty">No guides yet. Import a partner’s PDF to start.</p>}
        {partnersOf(guides).map((partner) => (
          <div key={partner.name} className="library-partner">
            <p className="library-partner-name">
              <span>{partner.name}</span>
              <span className="role">{roleLabel(partner.role)}</span>
            </p>
            <ul>
              {partner.versions.map((version) => {
                const id = version.guide.id;
                const side = id === left ? "left" : id === right ? "right" : undefined;
                return (
                  <li key={id}>
                    <Link
                      to={`/workspace?left=${encodeURIComponent(id)}`}
                      className="library-guide"
                      data-side={side}
                      aria-current={side ? "true" : undefined}
                      onClick={onNavigate}
                    >
                      <span className="library-marker" aria-hidden="true" />
                      <span className="library-version">{versionLabel(version)}</span>
                      <span className="count" title={`${version.requirements} rules`}>
                        {version.requirements}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </section>
      <div className="sidebar-foot">
        <button
          type="button"
          className="icon-button"
          onClick={onTheme}
          aria-label={theme === "dark" ? "Switch to the light theme" : "Switch to the dark theme"}
        >
          <ThemeIcon size={15} aria-hidden="true" />
        </button>
        <button type="button" className="icon-button" onClick={() => onOpen("help")} aria-label="Keyboard shortcuts">
          <Keyboard size={15} aria-hidden="true" />
        </button>
        <Link to="/" className="sidebar-about" onClick={onNavigate}>
          About
        </Link>
      </div>
    </aside>
  );
}

export function TopBar({ children, actions }: { children: ReactNode; actions?: ReactNode }) {
  const { toggleMenu } = useWorkspace();
  return (
    <header className="topbar">
      <button type="button" className="icon-button menu-button" onClick={toggleMenu} aria-label="Show the sidebar">
        <PanelLeft size={16} aria-hidden="true" />
      </button>
      <div className="crumbs">{children}</div>
      {actions && <div className="topbar-actions">{actions}</div>}
    </header>
  );
}
