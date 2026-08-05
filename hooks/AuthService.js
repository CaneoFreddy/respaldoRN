// services/AuthService.js
import AsyncStorage from '@react-native-async-storage/async-storage';

// const API_BASE_URL = 'http://192.168.5.233:808800/rdt'; // Base URL sin /sign_in
const API_BASE_URL = 'http://186.103.213.115:50940/rdt';
class AuthService {
  session = null;
  
  // Método para hacer login (equivalente a tu servicio de Angular)
  async login(username, password, remember = false) {
    try {
      const response = await fetch(`${API_BASE_URL}/sign_in`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          username,
          password
        })
      });

      // Parsear la respuesta
      const data = await response.json();
      console.log('Respuesta completa del backend:', data);

      // Verificar si la respuesta es exitosa
      // El backend devuelve {usuario: {...}, token: '...'} cuando es exitoso
      if (response.ok && data.usuario && data.token) {
        // Guardar usuario igual que en Angular: data.usuario
        await this.saveUserData(data.token, data.usuario, remember);
        
        return {
          success: true,
          status: response.status, // Usar el status HTTP, no del JSON
          user: data.usuario,
          token: data.token,
          message: data.mensaje || 'Login exitoso'
        };
      } else {
        // Error en login - usar el mensaje del backend
        return {
          success: false,
          status: response.status,
          message: data.mensaje || data.message || 'Credenciales incorrectas'
        };
      }

    } catch (error) {
      console.error('Error en login:', error);
      return {
        success: false,
        status: 500,
        message: error.message || 'Error de conexión'
      };
    }
  }

  // Guardar datos del usuario (equivalente a localStorage en Angular)
  async saveUserData(token, usuario, remember) {
    try {
      this.session = { token, usuario };

      if (remember) {
        await AsyncStorage.multiSet([
          ['userToken', token],
          ['usuario', JSON.stringify(usuario)],
          ['rememberLogin', 'true']
        ]);
      } else {
        await AsyncStorage.multiRemove(['userToken', 'usuario', 'rememberLogin']);
      }
    } catch (error) {
      console.error('Error guardando datos:', error);
    }
  }

  // Obtener token guardado
  async getToken() {
    try {
      return this.session?.token || await AsyncStorage.getItem('userToken');
    } catch (error) {
      console.error('Error obteniendo token:', error);
      return null;
    }
  }

  // Obtener datos del usuario - cambiar clave para coincidir con Angular
  async getUserData() {
    try {
      if (this.session?.usuario) return this.session.usuario;
      const userData = await AsyncStorage.getItem('usuario');
      return userData ? JSON.parse(userData) : null;
    } catch (error) {
      console.error('Error obteniendo usuario:', error);
      return null;
    }
  }

  // Cerrar sesión
  async logout() {
    try {
      this.session = null;
      await AsyncStorage.multiRemove(['userToken', 'usuario', 'rememberLogin']);
      return true;
    } catch (error) {
      console.error('Error cerrando sesión:', error);
      return false;
    }
  }

  // Verificar si está autenticado
  async isAuthenticated() {
    const token = await this.getToken();
    const user = await this.getUserData();
    return !!(token && user);
  }

  async shouldRememberLogin() {
    try {
      return (await AsyncStorage.getItem('rememberLogin')) === 'true';
    } catch (error) {
      console.error('Error leyendo preferencia de sesiÃ³n:', error);
      return false;
    }
  }
}

export default new AuthService();
