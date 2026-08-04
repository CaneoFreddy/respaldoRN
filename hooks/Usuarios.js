// services/UsuariosService.js
import AuthService from './AuthService';

class UsuariosService {
  constructor() {
    this.baseUrl = 'http://192.168.5.255:8088/rdt';
  }

  async getPersonal() {
    try {
      const url = `${this.baseUrl}/zona/get_personal_con_zonas_asignadas`;
      const token = await AuthService.getToken();
///zona/get_personal_con_zonas_asignadas_activo_labores
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'x-token': token || '',
        }
      });

      if (!response.ok) {
        throw new Error(`Error HTTP: ${response.status}`);
      }

      const data = await response.json();

      return {
        success: true,
        personal: data.personal
      };

    } catch (error) {
      console.error('❌ Error en getPersonal:', error);
      return {
        success: false,
        message: error.message || 'Error al cargar personal',
        personal: []
      };
    }
  }

  // Ya no necesitas estos métodos
  // getPersonalCache() { ... }
  // clearCache() { ... }
}

export default new UsuariosService();
