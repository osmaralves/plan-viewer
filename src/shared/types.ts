// Shared API payload and comment-model types, imported by both server and client.

export interface PlanFileMeta {
  name: string; // basename, e.g. "auth-refactor.md"
  mtimeMs: number;
}

export interface PlanFileContent extends PlanFileMeta {
  markdown: string; // raw file content
}

export interface Comment {
  id: string; // crypto.randomUUID()
  fileKey: string; // `${name}::${mtimeMs}` — version scoping (ADR-002)
  heading: string; // nearest section heading text ("" if before first heading)
  quote: string; // exact selected text
  occurrence: number; // Nth occurrence of quote within the section, for re-anchoring
  note: string;
  createdAt: string; // ISO timestamp
}
