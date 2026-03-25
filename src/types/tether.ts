export type Journal = {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
};

export type Thought = {
  id: string;
  /** Which named unravel this entry belongs to */
  journalId: string;
  body: string;
  /** Cached short line for lists and graph nodes */
  preview: string;
  title?: string;
  createdAt: number;
  updatedAt: number;
};

export type ThoughtLink = {
  id: string;
  fromThoughtId: string;
  toThoughtId: string;
  createdAt: number;
  note?: string;
};

export type TetherExportV1 = {
  version: 1;
  exportedAt: string;
  thoughts: Omit<Thought, "journalId">[];
  links: ThoughtLink[];
};

export type TetherExportV2 = {
  version: 2;
  exportedAt: string;
  journals: Journal[];
  thoughts: Thought[];
  links: ThoughtLink[];
};

export type TetherExportFile = TetherExportV1 | TetherExportV2;
