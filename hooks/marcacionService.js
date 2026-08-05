import AuthService from '../hooks/AuthService'; //   Ajusta la ruta según tu estructura

class MarcacionesService {
  constructor() {
    this.baseUrl = 'http://186.103.213.115:50940/rdt';
  }

  /**
   * Función auxiliar para obtener headers con token de autenticación
   * @returns {Promise<object>} Headers con Content-Type y x-token
   */
  async getHeaders() {
    try {
      const token = await AuthService.getToken();
      const headers = {
        'Content-Type': 'application/json',
        'x-token': token || '' // Token de autenticación
      };
      return headers;
    } catch (error) {
      console.error('Error al obtener token:', error);
      return {
        'Content-Type': 'application/json',
        'x-token': '' // Si hay error, enviar vacío (el backend manejará el error)
      };
    }
  }

  /**
   * @returns {Promise<{success: boolean, data?: any, message?: string}>}
   */
  async getMarcacionesLabores() {
    try {
      const url = `${this.baseUrl}/marcacion/get_marcaciones_labores`;
      const headers = await this.getHeaders();

      const response = await fetch(url, {
        method: 'GET',
        headers: headers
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
      const headers = await this.getHeaders();

      const response = await fetch(url, {
        method: 'GET',
        headers: headers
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
      const headers = await this.getHeaders();

      const response = await fetch(url, {
        method: 'POST',
        headers: headers,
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

  async getMarcacionesLaboresAdminWithDateFilter(filters = {}, legacyUserId = null) {
    try {
      let url = `${this.baseUrl}/marcacion/get_marcaciones_admin_with_date_filter`;
      const params = [];

      const normalizedFilters =
        typeof filters === 'object' && filters !== null && !Array.isArray(filters)
          ? filters
          : { fecha: filters, id_usuario: legacyUserId };

      const {
        fecha = null,
        id_usuario = null,
        id_labor = null,
        cod_cc = null,
        id_sector = null,
        id_sector_rendimiento = null
      } = normalizedFilters;
      
      if (fecha) {
        params.push(`fecha=${encodeURIComponent(fecha)}`);
      }
      
      if (id_usuario) {
        params.push(`id_usuario=${encodeURIComponent(id_usuario)}`);
      }

      if (id_labor) {
        params.push(`id_labor=${encodeURIComponent(id_labor)}`);
      }

      if (cod_cc) {
        params.push(`cod_cc=${encodeURIComponent(cod_cc)}`);
      }

      if (id_sector_rendimiento) {
        params.push(`id_sector_rendimiento=${encodeURIComponent(id_sector_rendimiento)}`);
      } else if (id_sector) {
        params.push(`id_sector=${encodeURIComponent(id_sector)}`);
      }
      
      if (params.length > 0) {
        url += `?${params.join('&')}`;
      }

      const headers = await this.getHeaders();

      const response = await fetch(url, {
        method: 'GET',
        headers: headers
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
      const headers = await this.getHeaders();

      const response = await fetch(url, {
        method: 'POST',
        headers: headers,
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
   * @param {number|null} id_usuario_autenticado - ID del usuario autenticado (opcional, para logs).
   * @returns {Promise<{success: boolean, data?: any, message?: string}>}
   */
  async deleteMarcacionLabor(id_marcacion_labores, estado, id_usuario_autenticado = null) {
    try {
      const url = `${this.baseUrl}/marcacion/delete_marcacion_labores`;
      const payload = { 
        id_marcacion_labores, 
        estado,
        ...(id_usuario_autenticado && { id_usuario_autenticado }) // Solo agregar si existe
      };
      const headers = await this.getHeaders();

      const response = await fetch(url, {
        method: 'POST',
        headers: headers,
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
      const headers = await this.getHeaders();

      const response = await fetch(url, {
        method: 'POST',
        headers: headers,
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

