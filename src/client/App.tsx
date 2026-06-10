import { useRef, useState } from "react";
import type { Comment } from "@shared/types";
import { FileListPane } from "./FileListPane";
import { DocumentView } from "./document/DocumentView";
import { CommentDrawer } from "./comments/CommentDrawer";
import { useComments } from "./comments/useComments";
import { useTheme, type Theme } from "./theme";

const THEME_LABEL: Record<Theme, string> = {
  light: "Light",
  dark: "Dark",
  system: "System",
};

/**
 * Three-pane shell: file list, rendered document, and a placeholder comment
 * drawer (filled by task_03). Owns the selected-file state and the theme toggle.
 */
export function App() {
  const [selectedName, setSelectedName] = useState<string | null>(null);
  const [fileKey, setFileKey] = useState<string | null>(null);
  const { theme, toggleTheme } = useTheme();
  const store = useComments(fileKey);
  const jumpRef = useRef<((comment: Comment) => void) | null>(null);

  return (
    <div className="app">
      <header className="app__header">
        <h1 className="app__brand">Plan Viewer</h1>
        <button
          type="button"
          className="app__theme-toggle"
          onClick={toggleTheme}
          aria-label={`Theme: ${THEME_LABEL[theme]}. Click to change.`}
        >
          Theme: {THEME_LABEL[theme]}
        </button>
      </header>
      <div className="app__panes">
        <aside className="app__pane app__pane--list">
          <FileListPane selectedName={selectedName} onSelect={setSelectedName} />
        </aside>
        <main className="app__pane app__pane--document">
          <DocumentView
            name={selectedName}
            comments={store.comments}
            onAddComment={store.add}
            onVersionChange={setFileKey}
            jumpRef={jumpRef}
          />
        </main>
        <aside className="app__pane app__pane--drawer" aria-label="Comments">
          <CommentDrawer
            comments={store.comments}
            planName={selectedName}
            onDelete={store.remove}
            onJump={(comment) => jumpRef.current?.(comment)}
          />
        </aside>
      </div>
    </div>
  );
}
