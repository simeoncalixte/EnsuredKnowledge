import { createClient } from '@supabase/supabase-js';
import type { Draft, Message, Query, Space, Transport } from './types';
export const workspaceId = '11111111-1111-4111-8111-111111111111';
// Browser-safe publishable key. All data authorization is enforced in PostgreSQL.
export const supabase = createClient(
  'https://wlekfsorpghkugourjmk.supabase.co',
  'sb_publishable_tRHL2z_DNvz7FDF6Ndx-vw_JJBpmeOd',
);
const columns =
  'id,workspace_id,source_page_id,source_page_title,title,body,sender,source_time_text,status,kind,thread_id,reply_to,needs_review,source_status,status_basis,origin,imported_at';
export const transport: Transport = {
  async spaces() {
    const { data, error } = await supabase.rpc('knowledge_collection_spaces', {
      p_workspace: workspaceId,
    });
    if (error) throw new Error(error.message);
    return data as Space[];
  },
  async search(q: Query) {
    const { data, error } = await supabase.rpc('knowledge_search_entries', {
      p_workspace: workspaceId,
      p_space: q.space,
      p_collection: q.collection,
      p_query: q.query,
      p_status: q.status,
      p_offset: q.offset,
    });
    if (error) throw new Error(error.message);
    return data as { items: Message[]; total: number };
  },
  async thread(id: string) {
    const rows: Message[] = [];
    for (let offset = 0; ; offset += 500) {
      const { data, error } = await supabase
        .from('knowledge_entry_projection')
        .select(columns)
        .eq('workspace_id', workspaceId)
        .eq('thread_id', id)
        .order('imported_at')
        .order('id')
        .range(offset, offset + 499);
      if (error) throw new Error(error.message);
      rows.push(...(data as Message[]));
      if (data.length < 500) break;
    }
    return rows.sort((a, b) => Number(a.reply_to !== null) - Number(b.reply_to !== null));
  },
  async post(d: Draft) {
    const { data, error } = await supabase.rpc('knowledge_post_message', {
      p_id: d.id,
      p_workspace: workspaceId,
      p_space: d.space,
      p_title: d.title,
      p_body: d.body,
      p_status: d.status,
      p_reply_to: d.replyTo,
    });
    if (error) throw new Error(error.message);
    return data as string;
  },
};
