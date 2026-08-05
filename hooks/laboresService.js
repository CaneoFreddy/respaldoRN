// services/LaboresService.js
import AuthService from './AuthService';

class LaboresService {
  constructor() {
    //http://192.168.0.5:8088/rdt
    // this.baseUrl = 'http://192.168.5.233:808800/rdt/labores';
    this.baseUrl = 'http://186.103.213.115:50940/rdt/labores';
    this.laboresCache = null;
  }

  async getTodasLasLabores() {
    try {
      if (this.laboresCache) {
        console.log('Devolviendo labores desde cache');
        return {
          success: true,
          usuarios: this.laboresCache
        };
      }

      const url = `${this.baseUrl}/get_labores_admin`;
      const token = await AuthService.getToken();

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

      // El backend ahora devuelve un array de usuarios con sus labores agrupadas
      this.laboresCache = Array.isArray(data) ? data : [];

      return {
        success: true,
        usuarios: this.laboresCache
      };

    } catch (error) {
      console.error('Error en getTodasLasLabores:', error);
      return {
        success: false,
        message: error.message || 'Error al cargar usuarios con labores',
        usuarios: []
      };
    }
  }

  getLaboresCache() {
    return this.laboresCache;
  }

  clearCache() {
    this.laboresCache = null;
  }
}

export default new LaboresService();
