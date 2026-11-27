import { afterEach, describe, test } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { composeStories } from '@storybook/react';
import * as stories from './Explorer.stories';
const composed = composeStories(stories);
Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
  value: function () {
    this.setAttribute('open', '');
  },
});
Object.defineProperty(HTMLDialogElement.prototype, 'close', {
  value: function () {
    this.removeAttribute('open');
  },
});
window.fetch = async () => {
  throw new Error('Network writes are blocked in interaction tests');
};
afterEach(cleanup);
describe('AIN-386 executable Storybook interactions', () => {
  for (const [name, Story] of Object.entries(composed)) {
    test(
      name,
      async () => {
        const { container } = render(<Story />);
        await Story.play?.({ canvasElement: container });
      },
      15000,
    );
  }
});
