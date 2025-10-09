// services/LaboresService.js
class LaboresOperadorService {
  constructor() {
    this.baseUrl = 'http://186.103.213.115:50940/rdt/labores';
    //local
    //http://192.168.5.233:8088/rdt/labores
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
      
      // 🔍 DEBUG: Ver qué retorna el backend
      console.log('📦 Respuesta del backend:', JSON.stringify(data, null, 2));
          console.log('📦 RESPUESTA COMPLETA:', JSON.stringify(data, null, 2));
    console.log('📦 PRIMER ITEM:', JSON.stringify(data[0], null, 2));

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