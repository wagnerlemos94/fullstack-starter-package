import { beforeEach, describe, expect, it, vi } from 'vitest';
import { authOptions } from '../pages/api/auth/[...nextauth]';
import { activeIdentity, permissions } from '../server/services/identity.service';

vi.mock('next-auth', () => ({ default: vi.fn() }));
vi.mock('../server/services/identity.service', () => ({ activeIdentity: vi.fn(), permissions: vi.fn() }));

const jwt = authOptions.callbacks!.jwt!;
const input = () => ({
  token: { sub: 'usuario-autenticado', name: 'Anterior', accessTokenExpiresAt: Date.now() + 60_000 },
  trigger: 'update',
} as Parameters<typeof jwt>[0]);

describe('atualização da sessão após editar a própria conta', () => {
  beforeEach(() => vi.resetAllMocks());

  it('relê o nome e as permissões pela identidade autenticada', async () => {
    vi.mocked(activeIdentity).mockResolvedValue({
      id: 'usuario-autenticado', cpf: '00000000535', nome: 'Nome salvo', perfilId: 'perfil-atual',
    });
    vi.mocked(permissions).mockResolvedValue({ USUARIO: ['VIEW'] });
    const params = input();
    params.session = { name: 'Nome falso', sub: 'outra-conta', resource: { USUARIO: ['UPDATE'] } };

    expect(await jwt(params)).toMatchObject({
      sub: 'usuario-autenticado', name: 'Nome salvo', resource: { USUARIO: ['VIEW'] },
    });
    expect(activeIdentity).toHaveBeenCalledWith('usuario-autenticado');
    expect(permissions).toHaveBeenCalledWith('perfil-atual');
  });

  it('preserva a sessão quando o banco estiver indisponível', async () => {
    vi.mocked(activeIdentity).mockRejectedValue(new Error('offline'));
    const params = input();
    expect(await jwt(params)).toEqual(params.token);
  });

  it('invalida a sessão quando a conta deixa de estar ativa', async () => {
    vi.mocked(activeIdentity).mockResolvedValue(null);
    expect(await jwt(input())).toMatchObject({ accessTokenExpiresAt: 0, resource: {} });
  });

  it('não consulta o banco com sessão expirada', async () => {
    const params = input();
    params.token.accessTokenExpiresAt = 0;
    expect(await jwt(params)).toEqual(params.token);
    expect(activeIdentity).not.toHaveBeenCalled();
  });
});
