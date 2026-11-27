export type Status = 'open' | 'closed';
export type Space = {
  source_page_id: string;
  source_page_title: string;
  total: number;
  open_count: number;
};
export type Message = {
  id: string;
  workspace_id: string;
  source_page_id: string;
  source_page_title: string;
  title: string;
  body: string;
  sender: string | null;
  source_time_text: string | null;
  status: Status;
  kind: string;
  thread_id: string;
  reply_to: string | null;
  needs_review: boolean;
  source_status: string;
  status_basis: string;
  origin: string;
  imported_at: string;
};
export type Query = { space: string | null; query: string; status: string; offset: number };
export type Draft = {
  id: string;
  space: string;
  title: string;
  body: string;
  status: Status;
  replyTo: string | null;
};
export interface Transport {
  spaces(): Promise<Space[]>;
  search(query: Query): Promise<{ items: Message[]; total: number }>;
  thread(id: string): Promise<Message[]>;
  post(draft: Draft): Promise<string>;
}
