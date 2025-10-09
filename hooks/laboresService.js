// services/LaboresService.js
class LaboresService {
  constructor() {
    //http://192.168.0.5:8088/rdt
    // this.baseUrl = 'http://186.103.213.115:50940/rdt/labores';
    this.baseUrl = 'http://186.103.213.115:50940/rdt/labores';
    this.laboresCache = null;
  }

  async getTodasLasLabores() {
    try {
      if (this.laboresCache) {
        console.log('Devolviendo labores desde cache');
        return {
          success: true,
          labores: this.laboresCache
        };
      }

      const url = `${this.baseUrl}/get_labores_admin`;

      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        }
      });

      if (!response.ok) {
        throw new Error(`Error HTTP: ${response.status}`);
      }

      const data = await response.json();

      // ⚠️ Ajusta si tu backend devuelve el array directo o un objeto { labores: [...] }
      this.laboresCache = data;

      return {
        success: true,
        labores: this.laboresCache
      };

    } catch (error) {
      console.error('Error en getTodasLasLabores:', error);
      return {
        success: false,
        message: error.message || 'Error al cargar labores',
        labores: []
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
