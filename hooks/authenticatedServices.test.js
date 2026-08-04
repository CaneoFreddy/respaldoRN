import AuthService from './AuthService';
import LaboresOperadorService from './laboresOperadorService';
import LaboresService from './laboresService';
import UsuariosService from './Usuarios';

jest.mock('./AuthService', () => ({
  __esModule: true,
  default: {
    getToken: jest.fn(),
  },
}));

describe('servicios móviles autenticados', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    AuthService.getToken.mockResolvedValue('token-prueba');
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: jest.fn().mockResolvedValue([]),
    });
    LaboresService.clearCache();
  });

  it('envía el JWT al consultar las labores del operador', async () => {
    await LaboresOperadorService.getLaboresPorUsuario(64, 3, null);

    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining('/get_labores_usuario?id_usuario=64&id_sector=3'),
      expect.objectContaining({
        headers: expect.objectContaining({ 'x-token': 'token-prueba' }),
      })
    );
  });

  it('envía el JWT al consultar las labores de administración', async () => {
    await LaboresService.getTodasLasLabores();

    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining('/get_labores_admin'),
      expect.objectContaining({
        headers: expect.objectContaining({ 'x-token': 'token-prueba' }),
      })
    );
  });

  it('envía el JWT al consultar el personal disponible', async () => {
    global.fetch.mockResolvedValueOnce({
      ok: true,
      json: jest.fn().mockResolvedValue({ personal: [] }),
    });

    await UsuariosService.getPersonal();

    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining('/zona/get_personal_con_zonas_asignadas'),
      expect.objectContaining({
        headers: expect.objectContaining({ 'x-token': 'token-prueba' }),
      })
    );
  });
});
