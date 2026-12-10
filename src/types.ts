export type OutputFormat = "linkedin" | "x_thread" | "summary";

export interface FormatOption {
  id: OutputFormat;
  title: string;
  subtitle: string;
  outputLabel: string;
}

export interface DraftItem {
  id: string;
  sourceContent: string;
  format: OutputFormat;
  result: string;
  wordCount: number;
  createdAt: number;
}

export const FORMAT_OPTIONS: FormatOption[] = [
  {
    id: "linkedin",
    title: "LinkedIn",
    subtitle: "Post",
    outputLabel: "LinkedIn post",
  },
  {
    id: "x_thread",
    title: "X",
    subtitle: "Thread",
    outputLabel: "X thread",
  },
  {
    id: "summary",
    title: "Summary",
    subtitle: "Short & clear",
    outputLabel: "Short summary",
  },
];
