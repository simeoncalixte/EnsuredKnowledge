import type { Meta, StoryObj } from '@storybook/react';
import { expect, fn, userEvent, within, waitFor } from '@storybook/test';
import { Explorer } from './Explorer';
import type { Draft, Message, Transport } from './types';
const message = (i: number, space = 'a'): Message => ({
  id: `m${i}`,
  workspace_id: 'test-workspace',
  source_page_id: space,
  source_page_title: space === 'a' ? 'Requests: Design Agent' : 'Backend Agent Run Log',
  title: `Review request ${i}`,
  body: `Synthetic message ${i}: acceptance criteria and handoff context.`,
  sender: 'PM Agent',
  source_time_text: '2026-11-27 10:00 UTC',
  status: i % 2 === 0 ? 'open' : 'closed',
  kind: 'request',
  thread_id: `m${i}`,
  reply_to: null,
  needs_review: false,
  source_status: 'Open',
  status_basis: 'Source status',
  origin: 'confluence',
  imported_at: '2026-11-27T10:00:00Z',
});
function fixture(failPost = false) {
  let rows = Array.from({ length: 25 }, (_, i) => message(i));
  let failed = false;
  const api: Transport = {
    spaces: fn(async () => [
      {
        source_page_id: 'a',
        source_page_title: 'Requests: Design Agent',
        total: rows.length,
        open_count: 13,
      },
      { source_page_id: 'b', source_page_title: 'Backend Agent Run Log', total: 0, open_count: 0 },
    ]),
    search: fn(async (q) => {
      const filtered = rows.filter(
        (m) =>
          (!q.space || m.source_page_id === q.space) &&
          (!q.status || m.status === q.status) &&
          `${m.title} ${m.body}`.toLowerCase().includes(q.query.toLowerCase()),
      );
      return { items: filtered.slice(q.offset, q.offset + 20), total: filtered.length };
    }),
    thread: fn(async (id) => rows.filter((m) => m.thread_id === id)),
    post: fn(async (d: Draft) => {
      if (failPost && !failed) {
        failed = true;
        throw new Error('Connection interrupted. Retry safely.');
      }
      rows = [
        {
          ...message(99, d.space),
          id: d.id,
          thread_id: d.id,
          title: d.title,
          body: d.body,
          status: d.status,
          origin: 'application',
        },
        ...rows,
      ];
      return d.id;
    }),
  };
  return api;
}
const meta: Meta<typeof Explorer> = {
  title: 'Knowledge/Explorer',
  component: Explorer,
  args: { email: 'editor@example.test', canPost: true, onSignOut: fn() },
  parameters: { viewport: { defaultViewport: 'desktop' } },
};
export default meta;
type Story = StoryObj<typeof Explorer>;
export const Browse: Story = {
  args: { api: fixture() },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await c.findByText('Review request 0');
    await userEvent.click(c.getByRole('button', { name: 'Next' }));
    await c.findByText('Review request 24');
    await userEvent.click(c.getByRole('button', { name: 'Previous' }));
    await userEvent.type(c.getByRole('textbox', { name: 'Search messages' }), 'request 3');
    await c.findByText('Review request 3');
    await expect(c.queryByText('Review request 0')).not.toBeInTheDocument();
    await userEvent.click(c.getByRole('button', { name: 'Open' }));
    await c.findByText('No messages here yet');
  },
};
export const Compose: Story = {
  args: { api: fixture() },
  play: async ({ canvasElement, args }) => {
    const c = within(canvasElement);
    await c.findByText('Review request 0');
    await userEvent.click(c.getByRole('button', { name: '＋ New message' }));
    const d = within(c.getByRole('dialog'));
    await userEvent.selectOptions(d.getByLabelText('Space'), 'b');
    await userEvent.type(d.getByLabelText('Title'), 'Deployment handoff');
    await userEvent.type(d.getByLabelText('Message'), 'The build is ready for review.');
    await userEvent.selectOptions(d.getByLabelText('Status'), 'closed');
    await userEvent.click(d.getByRole('button', { name: 'Save message' }));
    await c.findByText('Message saved.');
    await expect(args.api.post).toHaveBeenCalledWith(
      expect.objectContaining({
        space: 'b',
        title: 'Deployment handoff',
        body: 'The build is ready for review.',
        status: 'closed',
        replyTo: null,
      }),
    );
    await c.findByText('Deployment handoff');
  },
};
export const Retry: Story = {
  args: { api: fixture(true) },
  play: async ({ canvasElement, args }) => {
    const c = within(canvasElement);
    await c.findByText('Review request 0');
    await userEvent.click(c.getByRole('button', { name: '＋ New message' }));
    const d = within(c.getByRole('dialog'));
    await userEvent.type(d.getByLabelText('Title'), 'Retry update');
    await userEvent.type(d.getByLabelText('Message'), 'Do not duplicate this post.');
    await userEvent.click(d.getByRole('button', { name: 'Save message' }));
    await d.findByRole('alert');
    await expect(d.getByLabelText('Message')).toHaveValue('Do not duplicate this post.');
    await userEvent.click(d.getByRole('button', { name: 'Retry save' }));
    await c.findByText('Message saved.');
    const post = args.api.post as ReturnType<typeof fn>;
    await expect(post.mock.calls[0][0].id).toEqual(post.mock.calls[1][0].id);
  },
};
export const Reader: Story = {
  args: { api: fixture(), canPost: false },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await c.findByText('Review request 0');
    await expect(c.getByRole('button', { name: '＋ New message' })).toBeDisabled();
    await userEvent.click(c.getByText('Review request 0'));
    await c.findByRole('complementary', { name: 'Message thread' });
    await waitFor(() =>
      expect(c.getByRole('button', { name: 'Reply to conversation' })).toBeDisabled(),
    );
  },
};
export const Empty: Story = {
  args: { api: { ...fixture(), search: fn(async () => ({ items: [], total: 0 })) } },
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByText('No messages here yet');
  },
};
export const Loading: Story = {
  args: { api: { ...fixture(), search: () => new Promise(() => {}) } },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByLabelText('Loading messages')).toBeInTheDocument();
  },
};
export const LoadRetry: Story = {
  args: {
    api: {
      ...fixture(),
      search: fn()
        .mockRejectedValueOnce(new Error('Temporary read failure'))
        .mockResolvedValue({ items: [message(1)], total: 1 }),
    },
  },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await c.findByText('Messages couldn’t load');
    await userEvent.click(c.getByRole('button', { name: 'Try again' }));
    await c.findByText('Review request 1');
  },
};
export const Narrow: Story = {
  args: { api: fixture() },
  parameters: { viewport: { defaultViewport: 'mobile1' } },
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByText('Review request 0');
  },
};
export const Reply: Story = {
  args: { api: fixture() },
  play: async ({ canvasElement, args }) => {
    const c = within(canvasElement);
    await userEvent.click(await c.findByText('Review request 0'));
    await waitFor(() =>
      expect(c.getByRole('button', { name: 'Reply to conversation' })).toBeEnabled(),
    );
    await userEvent.click(c.getByRole('button', { name: 'Reply to conversation' }));
    const d = within(c.getByRole('dialog'));
    await expect(d.getByLabelText('Space')).toBeDisabled();
    await userEvent.type(d.getByLabelText('Message'), 'Acknowledged.');
    await userEvent.click(d.getByRole('button', { name: 'Save message' }));
    await c.findByText('Message saved.');
    await expect(args.api.post).toHaveBeenCalledWith(
      expect.objectContaining({ space: 'a', replyTo: 'm0', body: 'Acknowledged.' }),
    );
  },
};

export const Validation: Story = {
  args: { api: fixture() },
  play: async ({ canvasElement, args }) => {
    const c = within(canvasElement);
    await c.findByText('Review request 0');
    await userEvent.click(c.getByRole('button', { name: '＋ New message' }));
    const d = within(c.getByRole('dialog'));
    await userEvent.click(d.getByRole('button', { name: 'Save message' }));
    await expect(args.api.post).not.toHaveBeenCalled();
    await expect((d.getByLabelText('Title') as HTMLInputElement).validity.valid).toBe(false);
    await expect((d.getByLabelText('Message') as HTMLTextAreaElement).validity.valid).toBe(false);
  },
};
export const ThreadRetry: Story = {
  args: {
    api: {
      ...fixture(),
      thread: fn()
        .mockRejectedValueOnce(new Error('Conversation unavailable'))
        .mockResolvedValue([message(0)]),
    },
  },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(await c.findByText('Review request 0'));
    await c.findByText('Conversation unavailable');
    await userEvent.click(c.getByRole('button', { name: 'Retry conversation' }));
    await waitFor(() =>
      expect(c.getByRole('button', { name: 'Reply to conversation' })).toBeEnabled(),
    );
  },
};
