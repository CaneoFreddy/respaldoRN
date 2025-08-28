// services/LaboresService.js
class LaboresOperadorService {
  constructor() {
    this.baseUrl = 'http://192.168.5.212:8088/rdt/labores';
  }

  async getLaboresPorUsuario(id_usuario) {
    try {
      const url = `${this.baseUrl}/get_labores_usuario?id_usuario=${id_usuario}`;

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

      return {
        success: true,
        labores: data.labores || data // depende de cómo responda tu API
      };

    } catch (error) {
      console.error('Error en getLaboresPorUsuario:', error);
      return {
        success: false,
        message: error.message || 'Error al cargar labores',
        labores: []
      };
    }
  }
}

export default new LaboresOperadorService();
