import { fireEvent, screen } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';

jest.setTimeout(30_000);

it('renders the home screen', async () => {
  await renderRouter('./src/app', { initialUrl: '/' });
  expect(screen.getByLabelText('Nova contagem')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Nova contagem'));
  expect(await screen.findByText('Quem vai jogar?')).toBeTruthy();
});
