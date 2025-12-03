// services/LaboresService.js
class LaboresOperadorService {
  constructor() {
    this.baseUrl = 'http://186.103.213.115:50940/rdt/labores';
    //local
    //http://192.168.5.233:8088/rdt/labores
  }

  async getLaboresPorUsuario(id_usuario, id_sector = null) {
    try {
      let url = `${this.baseUrl}/get_labores_usuario?id_usuario=${id_usuario}`;
      
      // Si se proporciona id_sector, agregarlo como query parameter
      if (id_sector) {
        url += `&id_sector=${encodeURIComponent(id_sector)}`;
      }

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
      
      // ✅ Si data es un array, usarlo directamente
      const labores = Array.isArray(data) ? data : (data.labores || []);

      return {
        success: true,
        labores: labores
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