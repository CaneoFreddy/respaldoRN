// hooks/useAuth.js
import { useState, useEffect, useCallback } from 'react';
import AuthService from '../hooks/AuthService'; // Corregir la ruta - debería ser services, no hooks

export const useAuth = () => {
  const [isLoading, setIsLoading] = useState(false);
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  // Verificar si ya está autenticado al cargar el hook
  const checkAuthStatus = useCallback(async () => {
    try {
      setIsLoading(true);
      const storedToken = await AuthService.getToken();
      const userData = await AuthService.getUserData();
      
      if (storedToken && userData) {
        setToken(storedToken);
        setUser(userData);
        setIsAuthenticated(true);
        console.log('Usuario restaurado desde AsyncStorage:', userData);
      }
    } catch (error) {
      console.error('Error verificando autenticación:', error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    checkAuthStatus();
  }, [checkAuthStatus]);

  const login = useCallback(async (username, password, remember = false) => {
    try {
      setIsLoading(true);
      const result = await AuthService.login(username, password, remember);
      
      console.log('Resultado del AuthService:', result);
      
      if (result.success) {
        setUser(result.user);
        setToken(result.token);
        setIsAuthenticated(true);
        
        // Retornar la misma estructura que espera el LoginScreen
        return { 
          success: true, 
          status: result.status, // Importante: incluir el status
          user: result.user,
          token: result.token,
          message: result.message
        };
      } else {
        // Resetear estado en caso de error
        setUser(null);
        setToken(null);
        setIsAuthenticated(false);
        
        return { 
          success: false, 
          status: result.status,
          message: result.message
        };
      }
    } catch (error) {
      console.error('Error en useAuth login:', error);
      setUser(null);
      setToken(null);
      setIsAuthenticated(false);
      
      return { 
        success: false, 
        status: 500,
        message: 'Error inesperado'
      };
    } finally {
      setIsLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      setIsLoading(true);
      const success = await AuthService.logout();
      
      if (success) {
        setUser(null);
        setToken(null);
        setIsAuthenticated(false);
      }
      
      return success;
    } catch (error) {
      console.error('Error cerrando sesión:', error);
      return false;
    } finally {
      setIsLoading(false);
    }
  }, []);

  return {
    // Estados
    isLoading,
    user,
    token,
    isAuthenticated,
    
    // Métodos
    login,
    logout,
    checkAuthStatus
  };
};
