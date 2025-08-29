// services/UsuariosService.js
class UsuariosService {
  constructor() {
    // this.baseUrl = 'http://186.103.213.115:50940/rdt';
    this.baseUrl = 'http://186.103.213.115:50940/rdt';


    //192.168.0.5
    this.personalCache = null;
  }

  async getPersonal() {
    try {
      if (this.personalCache) {
        console.log('Devolviendo personal desde cache');
        return {
          success: true,
          personal: this.personalCache
        };
      }

      const url = `${this.baseUrl}/personal/get_personal_con_zonas`;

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

      // 👇 aquí está el cambio: guardar solo el array
      this.personalCache = data.personal;

      return {
        success: true,
        personal: this.personalCache
      };

    } catch (error) {
      console.error('Error en getPersonal:', error);
      return {
        success: false,
        message: error.message || 'Error al cargar personal',
        personal: []
      };
    }
  }

  getPersonalCache() {
    return this.personalCache;
  }

  clearCache() {
    this.personalCache = null;
  }
}

export default new UsuariosService();
