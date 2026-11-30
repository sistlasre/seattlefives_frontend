import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import CaptainDraft from '@/pages/CaptainDraft';
import ModeratorDraft from '@/pages/ModeratorDraft';
import DraftBoard from '@/pages/DraftBoard';
import { pickRestriction, playerGender } from '@/lib/draft-gender';
import type { Player } from '@/lib/types';
import { draftSnapshot, jsonResponse } from './fixtures';

const player = (id: string, gender: string, captain: string | null = null): Player => ({
  id, name: id, attributes: { Gender: gender }, is_drafted: !!captain, drafted_by: captain,
  draft_round: captain ? 0 : null, draft_pick_number: captain ? 1 : null,
});
function coedState() {
  const state = draftSnapshot();
  state.draft = { ...state.draft, coed: true, team_gender_limits: { man: 1, woman: 1 }, attribute_columns: ['Gender'], hidden_columns: [] };
  state.players = [player('captain', 'Male', 'c1'), player('male', 'm'), player('female', 'F')];
  return state;
}
function show(role: 'captain'|'moderator'|'board') {
  const route = role === 'board' ? '/draft/board/:draftId' : role === 'captain' ? '/draft/captain/:inviteToken' : '/draft/moderator/:moderatorToken';
  return render(<MemoryRouter initialEntries={[`/draft/${role}/test`]}><Routes>
    <Route path={route} element={role === 'captain' ? <CaptainDraft/> : role === 'moderator' ? <ModeratorDraft/> : <DraftBoard/>}/>
  </Routes></MemoryRouter>);
}

it('disables capped captain picks in the available list and queue, counting round zero', async () => {
  const state = coedState();
  const fetcher = vi.fn().mockResolvedValue(jsonResponse(state));
  vi.stubGlobal('fetch', fetcher);
  show('captain');
  await screen.findByRole('heading', { name: 'Fall Draft' });
  expect(screen.getByText(/Male: 1 \/ 1 — limit reached/)).toBeInTheDocument();
  const buttons = screen.getAllByRole('button', { name: 'Draft' });
  expect(buttons[1]).toBeDisabled();
  expect(buttons[0]).toBeEnabled();
  await waitFor(() => expect(screen.getAllByTitle('Add to queue')[1]).toBeEnabled());
  fireEvent.click(screen.getAllByTitle('Add to queue')[1]);
  fireEvent.click(screen.getByRole('button', { name: /Queue \(1\)/ }));
  expect(screen.getByRole('button', { name: 'Draft' })).toBeDisabled();
  expect(fetcher.mock.calls.some(([url]) => url.endsWith('/actions'))).toBe(false);
  fireEvent.click(screen.getByRole('button', { name: /Board/ }));
  expect(screen.getByRole('columnheader', { name: 'Round' })).toBeInTheDocument();
});

it('blocks captain confirmation if a new snapshot reaches the gender limit', async () => {
  let state = coedState();
  state.players = state.players.filter(p => !p.is_drafted);
  vi.stubGlobal('fetch', vi.fn().mockImplementation(() => Promise.resolve(jsonResponse(state))));
  show('captain');
  await screen.findByRole('heading', { name: 'Fall Draft' });
  fireEvent.click(screen.getAllByRole('button', { name: 'Draft' })[1]);
  expect(screen.getByRole('button', { name: 'Draft This Player' })).toBeEnabled();
  state = { ...state, draft: { ...state.draft, version: 9 }, players: [...state.players, player('assigned', 'man', 'c1')] };
  fireEvent(document, new Event('visibilitychange'));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Draft This Player' })).toBeDisabled());
  expect(screen.getByRole('alert')).toHaveTextContent('Male limit reached');
});

it.each(['Blind pick', 'Manual assign'])('blocks moderator %s selections for capped teams and recalculates on captain change', async label => {
  const state = coedState();
  state.role = 'moderator'; state.captain_id = null;
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(state)));
  show('moderator');
  fireEvent.click(await screen.findByRole('button', { name: label }));
  expect(screen.getByLabelText('Select player 2')).toBeDisabled();
  expect(screen.getByLabelText('Select player 1')).toBeEnabled();
  fireEvent.change(screen.getByLabelText('Captain'), { target: { value: 'c2' } });
  fireEvent.click(screen.getByLabelText('Select player 2'));
  expect(screen.getByRole('button', { name: 'Review selection' })).toBeEnabled();
  fireEvent.change(screen.getByLabelText('Captain'), { target: { value: 'c1' } });
  expect(screen.getByRole('button', { name: 'Review selection' })).toBeDisabled();
});

it('rechecks moderator eligibility on the confirmation screen', async () => {
  let state = coedState();
  state.role = 'moderator'; state.captain_id = null;
  state.players = state.players.filter(p => !p.is_drafted);
  vi.stubGlobal('fetch', vi.fn().mockImplementation(() => Promise.resolve(jsonResponse(state))));
  show('moderator');
  fireEvent.click(await screen.findByRole('button', { name: 'Blind pick' }));
  fireEvent.click(screen.getByLabelText('Select player 2'));
  fireEvent.click(screen.getByRole('button', { name: 'Review selection' }));
  expect(screen.getByRole('button', { name: 'Confirm pick' })).toBeEnabled();
  state = { ...state, draft: { ...state.draft, version: 9, team_gender_limits: { man: 0 } } };
  fireEvent(document, new Event('visibilitychange'));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Confirm pick' })).toBeDisabled());
});

it.each([
  { role: 'board' as const, coed: true },
  { role: 'board' as const, coed: false },
  { role: 'captain' as const, coed: true },
  { role: 'captain' as const, coed: false },
])('sorts $role teams and rosters alphabetically; coed=$coed', async ({ role, coed }) => {
  const state = coedState();
  state.role = role; state.captain_id = role === 'captain' ? 'c1' : null;
  state.draft.coed = coed; state.draft.attribute_columns = coed ? ['Gender'] : [];
  state.captains[0].name = 'Zebras'; state.captains[1].name = 'alphas';
  state.players = [
    player('Zoe', 'Female', 'c2'), player('Bob', 'Male', 'c2'),
    player('amy', 'woman', 'c2'), player('Aaron', 'man', 'c2'),
    player('Taylor', 'non-binary', 'c2'), player('Unknown', '', 'c2'),
  ];
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(state)));
  show(role);
  if (role === 'captain') fireEvent.click(await screen.findByRole('button', { name: 'Rosters' }));
  const table = await screen.findByRole('table', { name: 'Public team rosters' });
  const roster = within(table);
  expect(roster.getAllByRole('columnheader').map(header => header.textContent)).toEqual(coed
    ? ['Captain', 'alphasFemale: 2 · Male: 2', 'ZebrasFemale: 0 · Male: 0']
    : ['Captain', 'alphas6 players', 'Zebras0 players']);
  expect(roster.queryByRole('columnheader', { name: 'Round' })).not.toBeInTheDocument();
  expect(roster.getAllByRole('cell').map(item => item.textContent).filter(text => text !== '—')).toEqual(coed
    ? ['amy', 'Zoe', 'Aaron', 'Bob', 'Taylor', 'Unknown']
    : ['Aaron', 'amy', 'Bob', 'Taylor', 'Unknown', 'Zoe']);
  if (coed) {
    expect(roster.getByRole('rowgroup', { name: 'Female players' })).toBeInTheDocument();
    expect(roster.getByRole('rowgroup', { name: 'Male players' })).toBeInTheDocument();
    expect(roster.getByRole('rowgroup', { name: 'Non-binary players' })).toBeInTheDocument();
    expect(roster.getByRole('rowgroup', { name: 'Other players' })).toBeInTheDocument();
  }
});

it('supports legacy Gender columns and normalized values without affecting unlimited categories', () => {
  const state = coedState();
  expect(playerGender(player('x', ' fEmAle '))).toBe('woman');
  expect(playerGender(player('x', 'nonbinary'))).toBe('non-binary');
  expect(pickRestriction(state.draft, state.players, 'c1', player('x', 'M'))).toMatch(/Male limit reached/);
  expect(pickRestriction({ ...state.draft, team_gender_limits: { woman: 0 } }, [], 'c1', player('x', 'F'))).toMatch(/Female limit reached/);
  expect(pickRestriction({ ...state.draft, team_gender_limits: {} }, state.players, 'c1', player('x', 'M'))).toBeNull();
});
