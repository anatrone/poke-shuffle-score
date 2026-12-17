import * as actions from '@/store/game-actions';

const NOW = new Date('2026-12-16T12:00:00Z');

function setup() {
  const game = actions.createGame([' Ana ', 'Bia'], NOW);
  const [ana, bia] = game.players;
  const [withHost, hostId] = actions.addHost(game, ana.id, '043');
  return { game: withHost, ana: ana.id, bia: bia.id, hostId };
}

describe('game actions', () => {
  it('creates a game with trimmed players and a base Pokécentro', () => {
    const game = actions.createGame([' Ana ', 'Bia'], NOW);
    expect(game.createdAt).toBe('2026-12-16T12:00:00.000Z');
    expect(game.players.map((p) => p.name)).toEqual(['Ana', 'Bia']);
    expect(game.players[0]).toMatchObject({ hosts: [], pokecentro: { cardId: 'pc01', cards: 0 } });
    expect(new Set([game.id, ...game.players.map((p) => p.id)]).size).toBe(3);
  });

  it('adds, renames and removes players', () => {
    const { game, ana } = setup();
    const added = actions.addPlayer(game, 'Caio');
    expect(added.players.map((p) => p.name)).toEqual(['Ana', 'Bia', 'Caio']);
    expect(actions.renamePlayer(added, ana, ' Aninha ').players[0].name).toBe('Aninha');
    expect(actions.removePlayer(added, ana).players.map((p) => p.name)).toEqual(['Bia', 'Caio']);
    expect(() => actions.removePlayer(added, 'nope')).toThrow('unknown player nope');
    expect(() => actions.renamePlayer(added, 'nope', 'x')).toThrow('unknown player nope');
  });

  it('adds gyms and Pokédexes, changes and removes them', () => {
    const { game, ana, hostId } = setup();
    const [withDex, dexId] = actions.addHost(game, ana, null);
    expect(withDex.players[0].hosts.map((h) => h.cardId)).toEqual(['043', null]);
    const changed = actions.setHostCard(withDex, ana, dexId, '001');
    expect(changed.players[0].hosts[1].cardId).toBe('001');
    expect(actions.removeHost(changed, ana, hostId).players[0].hosts.map((h) => h.id)).toEqual([dexId]);
    expect(() => actions.removeHost(changed, ana, 'nope')).toThrow('unknown host nope');
    expect(() => actions.setHostCard(changed, ana, 'nope', null)).toThrow('unknown host nope');
  });

  it('stacks, replaces and removes cards in a slot', () => {
    const { game, ana, hostId } = setup();
    let g = actions.addToSlot(game, ana, hostId, 'left', '070');
    g = actions.addToSlot(g, ana, hostId, 'left', '071');
    expect(g.players[0].hosts[0].slots.left).toEqual(['070', '071']);
    g = actions.replaceInSlot(g, ana, hostId, 'left', 0, '072');
    expect(g.players[0].hosts[0].slots.left).toEqual(['072', '071']);
    g = actions.removeFromSlot(g, ana, hostId, 'left', 1);
    expect(g.players[0].hosts[0].slots).toEqual({ top: [], bottom: [], left: ['072'], right: [] });
    expect(() => actions.replaceInSlot(g, ana, hostId, 'left', 3, '070')).toThrow('no card 3 in left');
    expect(() => actions.removeFromSlot(g, ana, hostId, 'top', 0)).toThrow('no card 0 in top');
    expect(() => actions.addToSlot(g, ana, 'nope', 'top', '070')).toThrow('unknown host nope');
  });

  it('saves a whole host without sharing arrays with the caller', () => {
    const { game, ana, hostId } = setup();
    const host = { id: hostId, cardId: '001', slots: { ...actions.emptySlots(), top: ['114'] } };
    const saved = actions.saveHost(game, ana, host);
    host.slots.top.push('124');
    expect(saved.players[0].hosts[0]).toEqual({ id: hostId, cardId: '001', slots: { ...actions.emptySlots(), top: ['114'] } });
  });

  it('updates the Pokécentro and validates the card count', () => {
    const { game, ana } = setup();
    const g = actions.setPokecentro(actions.setPokecentro(game, ana, { cards: 4 }), ana, { cardId: 'pc06' });
    expect(g.players[0].pokecentro).toEqual({ cardId: 'pc06', cards: 4 });
    expect(() => actions.setPokecentro(game, ana, { cards: -1 })).toThrow('non-negative integer');
    expect(() => actions.setPokecentro(game, ana, { cards: 1.5 })).toThrow('non-negative integer');
  });

  it('keeps manual points only while their card stays in place', () => {
    const { game, ana, bia, hostId } = setup();
    let g = actions.addToSlot(game, ana, hostId, 'right', '070');
    g = actions.setManualPoints(g, `${hostId}:right:0`, 12);
    g = actions.setManualPoints(g, 'other:right:0', 3);
    expect(g.manualPoints).toEqual({ [`${hostId}:right:0`]: 12, 'other:right:0': 3 });
    expect(actions.setManualPoints(g, 'other:right:0', null).manualPoints).toEqual({ [`${hostId}:right:0`]: 12 });
    expect(actions.addToSlot(g, ana, hostId, 'right', '071').manualPoints).toEqual({ 'other:right:0': 3 });
    expect(actions.addToSlot(g, ana, hostId, 'left', '071').manualPoints).toHaveProperty([`${hostId}:right:0`]);
    expect(actions.removeHost(g, ana, hostId).manualPoints).toEqual({ 'other:right:0': 3 });
    expect(actions.removePlayer(g, ana).manualPoints).toEqual({ 'other:right:0': 3 });
    expect(actions.removePlayer(g, bia).manualPoints).toEqual(g.manualPoints);
    expect(actions.saveHost(g, ana, g.players[0].hosts[0]).manualPoints).toEqual({ 'other:right:0': 3 });
  });

  it('bumps updatedAt on every change', () => {
    const game = actions.createGame(['Ana'], new Date('2020-01-01T00:00:00Z'));
    expect(actions.addPlayer(game, 'Bia').updatedAt > game.updatedAt).toBe(true);
  });

  it('makes unique ids', () => {
    const ids = new Set(Array.from({ length: 1000 }, () => actions.makeId('x')));
    expect(ids.size).toBe(1000);
  });
});
