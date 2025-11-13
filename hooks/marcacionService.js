// services/MarcacionesService.js
/**
 * Servicio para gestionar las peticiones a la API de marcaciones.
 * Traducido de la versión de Angular a React Native usando la API de fetch.
 */
class MarcacionesService {
  /**
   * La URL base para las peticiones a la API.
   * Por favor, asegúrate de que esta URL sea accesible desde el emulador o dispositivo físico.
   */
  constructor() {
    this.baseUrl = 'http://192.168.5.233:8088/rdt';
      //  this.baseUrl = 'http://192.168.5.233:8088/rdt';
  }
//192.168.0.5
  /**
   * Obtiene las marcaciones de labores del operador.
   * @returns {Promise<{success: boolean, data?: any, message?: string}>}
   */
  async getMarcacionesLabores() {
    try {
      const url = `${this.baseUrl}/marcacion/get_marcaciones_labores`;
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        }
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || errorData.mensaje || `Error HTTP: ${response.status}`);
      }

      const data = await response.json();
      return {
        success: true,
        data: data
      };
    } catch (error) {
      console.error('Error en getMarcacionesLabores:', error);
      return {
        success: false,
        message: error.message || 'Error al obtener marcaciones de labores.'
      };
    }
  }

  /**
   * Obtiene las marcaciones de labores del administrador.
   * @returns {Promise<{success: boolean, data?: any, message?: string}>}
   */
  async getMarcacionesLaboresAdmin() {
    try {
      const url = `${this.baseUrl}/marcacion/get_marcaciones_admin`;
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        }
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || errorData.mensaje || `Error HTTP: ${response.status}`);
      }

      const data = await response.json();
      return {
        success: true,
        data: data
      };
    } catch (error) {
      console.error('Error en getMarcacionesLaboresAdmin:', error);
      return {
        success: false,
        message: error.message || 'Error al obtener marcaciones de administrador.'
      };
    }
  }

  /**
   * Añade una marcación como operador.
   * @param {object} data - Los datos de la marcación a añadir.
   * @returns {Promise<{success: boolean, data?: any, message?: string}>}
   */
  async addMarcacionOperador(data) {
    try {
      const url = `${this.baseUrl}/marcacion/add_marcacion_labores_operador`;
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data)
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || errorData.mensaje || `Error HTTP: ${response.status}`);
      }

      const responseData = await response.json();
      return {
        success: true,
        data: responseData
      };
    } catch (error) {
      console.error('Error en addMarcacionOperador:', error);
      return {
        success: false,
        message: error.message || 'Error al agregar marcación del operador.'
      };
    }
  }
    async getMarcacionesLaboresAdminWithDateFilter(fecha = null, id_usuario = null) {
      // id_usuario puede ser number, null o undefined
    try {
      let url = `${this.baseUrl}/marcacion/get_marcaciones_admin_with_date_filter`;
      const params = [];
      
      // Si se proporciona fecha, agregarla como query parameter
      if (fecha) {
        params.push(`fecha=${encodeURIComponent(fecha)}`);
      }
      
      // Si se proporciona id_usuario, agregarlo como query parameter
      if (id_usuario) {
        params.push(`id_usuario=${encodeURIComponent(id_usuario)}`);
      }
      
      if (params.length > 0) {
        url += `?${params.join('&')}`;
      }

      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        }
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || errorData.mensaje || `Error HTTP: ${response.status}`);
      }

      const data = await response.json();
      return {
        success: true,
        data: data
      };
    } catch (error) {
      console.error('Error en getMarcacionesLaboresAdminWithDateFilter:', error);
      return {
        success: false,
        message: error.message || 'Error al obtener marcaciones de administrador con filtro de fecha.'
      };
    }
  }
  /**
   * Añade una marcación como administrador.
   * @param {object} data - Los datos de la marcación a añadir.
   * @returns {Promise<{success: boolean, data?: any, message?: string}>}
   */
  async addMarcacionAdmin(data) {
    try {
      const url = `${this.baseUrl}/marcacion/add_marcacion_labores_admin`;
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data)
      });

      if (!response.ok) {
        // CAMBIO CRÍTICO: Extraer el mensaje del backend antes de lanzar el error
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || errorData.mensaje || `Error HTTP: ${response.status}`);
      }

      const responseData = await response.json();
      return {
        success: true,
        data: responseData
      };
    } catch (error) {
      console.error('Error en addMarcacionAdmin:', error);
      return {
        success: false,
        message: error.message || 'Error al agregar marcación del administrador.'
      };
    }
  }

  /**
   * Elimina una marcación de labor cambiando su estado.
   * @param {number} id_marcacion_labores - ID de la marcación a eliminar.
   * @param {number} estado - El nuevo estado (por ejemplo, 0 para eliminado).
   * @returns {Promise<{success: boolean, data?: any, message?: string}>}
   */
  async deleteMarcacionLabor(id_marcacion_labores, estado) {
    try {
      const url = `${this.baseUrl}/marcacion/delete_marcacion_labores`;
      const payload = { id_marcacion_labores, estado };

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || errorData.mensaje || `Error HTTP: ${response.status}`);
      }

      const responseData = await response.json();
      return {
        success: true,
        data: responseData
      };
    } catch (error) {
      console.error('Error en deleteMarcacionLabor:', error);
      return {
        success: false,
        message: error.message || 'Error al eliminar marcación.'
      };
    }
  }

  

  /**
   * Actualiza el horario de una marcación.
   * @param {object} data - Los datos de la marcación a actualizar.
   * @returns {Promise<{success: boolean, data?: any, message?: string}>}
   */
  async updHorarioMarcacion(data) {
    try {
      const url = `${this.baseUrl}/marcacion/upd_horario`;

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data)
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || errorData.mensaje || `Error HTTP: ${response.status}`);
      }

      const responseData = await response.json();
      return {
        success: true,
        data: responseData
      };
    } catch (error) {
      console.error('Error en updHorarioMarcacion:', error);
      return {
        success: false,
        message: error.message || 'Error al actualizar el horario.'
      };
    }
  }
}

// Exportar una única instancia para usarla en toda la aplicación (Singleton).
export default new MarcacionesService();