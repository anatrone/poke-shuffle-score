import { fireEvent, render, screen } from '@testing-library/react-native';

import { NameModal } from '@/components/name-modal';

function modal(visible: boolean, onSave = jest.fn()) {
  return <NameModal visible={visible} title="Nome do jogador" initial="Ana" onCancel={jest.fn()} onSave={onSave} />;
}

describe('NameModal', () => {
  it('starts with the initial name and saves it trimmed', async () => {
    const onSave = jest.fn();
    await render(modal(true, onSave));
    expect(screen.getByLabelText('Nome do jogador').props.value).toBe('Ana');
    await fireEvent.changeText(screen.getByLabelText('Nome do jogador'), '  Bia ');
    await fireEvent.press(screen.getByLabelText('Salvar'));
    expect(onSave).toHaveBeenCalledWith('Bia');
  });

  it('does not save a blank name', async () => {
    const onSave = jest.fn();
    await render(modal(true, onSave));
    await fireEvent.changeText(screen.getByLabelText('Nome do jogador'), '   ');
    await fireEvent.press(screen.getByLabelText('Salvar'));
    expect(onSave).not.toHaveBeenCalled();
  });

  it('forgets what was typed when it is closed and opened again', async () => {
    const view = await render(modal(true));
    await fireEvent.changeText(screen.getByLabelText('Nome do jogador'), 'Rascunho');
    await view.rerender(modal(false));
    await view.rerender(modal(true));
    expect(screen.getByLabelText('Nome do jogador').props.value).toBe('Ana');
  });
});
