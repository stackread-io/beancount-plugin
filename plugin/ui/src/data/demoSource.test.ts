import { describe, expect, it } from 'vitest';
import { claudeChatLink, CLAUDE_LINK_LIMIT } from '../chat/claudeLink';
import { demoDrafts } from '../demo/plan';
import { createDemoSource } from './demoSource';

describe('the working state of the demo source (spec #134)', () => {
  it('starts with the demo drafts and one open task for each draft that waits', async () => {
    const source = createDemoSource();
    expect((await source.planDrafts()).drafts).toEqual(demoDrafts());
    const { tasks } = await source.claudeTasks();
    expect(tasks.map((task) => [task.draft_id, task.state])).toEqual([['schuldenfrei', 'wartet']]);
    expect(tasks[0].prompt).toBe('Bearbeite im Haushaltsbuch die offene Nachricht zum Entwurf „Schuldenfrei in 2 Jahren“ mit `/beancount:inbox`.');
    expect(claudeChatLink(tasks[0].prompt).length).toBeLessThan(CLAUDE_LINK_LIMIT);
  });

  it('stores a goal as a new draft that waits, with a name from the goal, and changes the version', async () => {
    const source = createDemoSource();
    const before = await source.workingStateVersion();
    const loaded = (await source.planDrafts()).drafts;
    const task = await source.sendMessage('Ich will pro Monat 200 € weniger ausgeben.');
    expect((await source.workingStateVersion()).version).not.toBe(before.version);
    // The data that a page already has does not change.
    expect(loaded).toEqual(demoDrafts());
    const { drafts } = await source.planDrafts();
    const draft = drafts.find((item) => item.id === task.draft_id);
    expect(draft).toMatchObject({ name: 'Ich will pro Monat 200 € we…', state: 'wartet', proposal: null });
    expect(draft?.name).toHaveLength(28);
    expect(draft?.messages.map((message) => [message.author, message.text])).toEqual([['du', 'Ich will pro Monat 200 € weniger ausgeben.']]);
    expect(drafts.map((item) => item.name)).toEqual([...drafts.map((item) => item.name)].sort((a, b) => a.localeCompare(b, 'de')));
    expect((await source.claudeTasks()).tasks.at(-1)).toEqual(task);
    expect(task.prompt).toContain(`„${draft?.name}“`);
  });

  it('stores an answer on its draft and keeps a second source apart', async () => {
    const source = createDemoSource();
    const task = await source.sendMessage('Freizeit', 'urlaub');
    const draft = (await source.planDrafts()).drafts.find((item) => item.id === 'urlaub');
    expect(task).toMatchObject({ draft_id: 'urlaub', message_index: 6, state: 'wartet' });
    expect(draft?.state).toBe('wartet');
    expect(draft?.messages).toHaveLength(7);
    expect(draft?.messages.at(-1)).toMatchObject({ author: 'du', text: 'Freizeit', answers: null });
    expect((await createDemoSource().planDrafts()).drafts).toEqual(demoDrafts());
  });
});
