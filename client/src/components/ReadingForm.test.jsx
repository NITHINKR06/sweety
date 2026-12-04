import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import ReadingForm from './ReadingForm.jsx';
import { api } from '../api.js';

vi.mock('../api.js', () => ({
  api: { createReading: vi.fn(), updateReading: vi.fn() },
}));

const setup = (props = {}) => {
  const onSaved = vi.fn();
  render(<ReadingForm defaultDate="2026-10-14" onSaved={onSaved} onCancel={() => {}} {...props} />);
  return { onSaved, user: userEvent.setup() };
};

beforeEach(() => vi.clearAllMocks());

test('asks for a value when it is empty', async () => {
  const { user } = setup();
  await user.click(screen.getByRole('button', { name: /save reading/i }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Please enter a glucose value.');
  expect(api.createReading).not.toHaveBeenCalled();
});

test.each(['39', '601', '120.5'])('rejects %s as out of range', async (value) => {
  const { user } = setup();
  await user.type(screen.getByLabelText(/glucose/i), value);
  await user.click(screen.getByRole('button', { name: /save reading/i }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Value must be between 40 and 600 mg/dl.');
});

test('rejects a future date', async () => {
  const { user } = setup({ defaultDate: '2999-01-01' });
  await user.type(screen.getByLabelText(/glucose/i), '110');
  await user.click(screen.getByRole('button', { name: /save reading/i }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Date cannot be in the future.');
});

test('submits a valid reading', async () => {
  api.createReading.mockResolvedValue({});
  const { user, onSaved } = setup();
  await user.type(screen.getByLabelText(/glucose/i), '112');
  await user.selectOptions(screen.getByLabelText(/time slot/i), 'after_lunch');
  await user.click(screen.getByRole('button', { name: /save reading/i }));
  await waitFor(() =>
    expect(api.createReading).toHaveBeenCalledWith({ date: '2026-10-14', slot: 'after_lunch', value: 112 })
  );
  expect(onSaved).toHaveBeenCalledWith('2026-10-14');
});

test('shows the server error, such as a duplicate slot', async () => {
  api.createReading.mockRejectedValue(new Error('You already have an After lunch reading for this date.'));
  const { user } = setup();
  await user.type(screen.getByLabelText(/glucose/i), '112');
  await user.click(screen.getByRole('button', { name: /save reading/i }));
  expect(await screen.findByRole('alert')).toHaveTextContent('You already have an After lunch reading');
});

test('edit mode fills the form and calls update', async () => {
  api.updateReading.mockResolvedValue({});
  const { user, onSaved } = setup({ editing: { id: 7, date: '2026-10-10', slot: 'morning', value: 100 } });
  expect(screen.getByLabelText(/glucose/i)).toHaveValue(100);
  await user.clear(screen.getByLabelText(/glucose/i));
  await user.type(screen.getByLabelText(/glucose/i), '105');
  await user.click(screen.getByRole('button', { name: /save changes/i }));
  await waitFor(() =>
    expect(api.updateReading).toHaveBeenCalledWith(7, { date: '2026-10-10', slot: 'morning', value: 105 })
  );
  expect(onSaved).toHaveBeenCalled();
});
