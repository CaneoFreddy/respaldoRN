// app/login.tsx
import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, ActivityIndicator, Image } from 'react-native';
import { router } from 'expo-router';
import { useAuth } from '../hooks/useAuth';
import AuthService from '../hooks/AuthService';

export default function LoginScreen() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(false);
  const [errors, setErrors] = useState({ username: '', password: '' });

  const { login, isLoading } = useAuth();

  useEffect(() => {
    let isActive = true;

    const restoreRememberedSession = async () => {
      if (!await AuthService.shouldRememberLogin()) return;

      const [token, usuario] = await Promise.all([
        AuthService.getToken(),
        AuthService.getUserData()
      ]);
      if (!isActive || !token || !usuario) return;

      if (usuario.admin_app) {
        router.replace('/(admin)/uno');
      } else if (usuario.operador_app) {
        router.replace('/(operador)/tres');
      } else {
        await AuthService.logout();
      }
    };

    restoreRememberedSession();
    return () => { isActive = false; };
  }, []);

  // Validación de campos
  const validateFields = () => {
    const newErrors = { username: '', password: '' };
    let isValid = true;

    if (!username.trim()) {
      newErrors.username = 'El usuario es requerido';
      isValid = false;
    }

    if (!password.trim()) {
      newErrors.password = 'La contraseña es requerida';
      isValid = false;
    }

    setErrors(newErrors);
    return isValid;
  };

  const handleLogin = async () => {
    // Resetear errores
    setErrors({ username: '', password: '' });

    // Validar campos
    if (!validateFields()) {
      return;
    }

    try {
      console.log('Iniciando login con:', { username, password });

      // Llamar al método de login
      const result = await login(username, password, remember);
      console.log('Resultado completo del login:', result);

      if (result.success && result.status === 200) {
        // Login exitoso
        const usuario = result.user;
        console.log('Usuario logueado:', usuario);

        // Lógica de navegación igual que en Ionic/Angular
        if (usuario.admin_app) {
          console.log('Usuario tiene permisos de admin, navegando...');
          router.replace('/(admin)/uno');
        } else if (usuario.operador_app) {
          console.log('Usuario tiene permisos de operador, navegando...');
          router.replace('/(operador)/tres');
        } else {
          console.log('Usuario sin permisos específicos');
          Alert.alert(
            'Sin permisos',
            'Tu usuario no tiene permisos para acceder a la aplicación',
            [{ text: 'OK' }]
          );
        }
      } else {
        // Error en login
        const errorMessage = result.message || 'Credenciales incorrectas';
        console.log('Error de login:', {
          status: result.status,
          message: errorMessage,
          fullResult: result
        });

        Alert.alert(
          'Error de autenticación',
          errorMessage,
          [{ text: 'OK' }]
        );
      }
    } catch (error) {
      console.error('Error inesperado en handleLogin:', error);
      Alert.alert(
        'Error',
        'Ocurrió un error inesperado. Intenta nuevamente.',
        [{ text: 'OK' }]
      );
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        {/* Logo */}
        <Image
          source={require('../assets/images/HlcMarcaciones.png')}
          style={styles.logoImage}
          resizeMode="contain"
        />

        {/* Título */}
        <Text style={styles.title}>Iniciar Sesión</Text>

        {/* Campo Usuario */}
        <View style={styles.inputContainer}>
          <Text style={styles.label}>Usuario</Text>
          <TextInput
            style={[styles.input, errors.username ? styles.inputError : null]}
            placeholder="Ingresa tu usuario"
            placeholderTextColor="#999"
            value={username}
            onChangeText={setUsername}
            editable={!isLoading}
            autoCapitalize="none"
            autoCorrect={false}
          />
          {errors.username ? <Text style={styles.errorText}>{errors.username}</Text> : null}
        </View>

        {/* Campo Contraseña */}
        <View style={styles.inputContainer}>
          <Text style={styles.label}>Contraseña</Text>
          <TextInput
            style={[styles.input, errors.password ? styles.inputError : null]}
            placeholder="Ingresa tu contraseña"
            placeholderTextColor="#999"
            secureTextEntry
            value={password}
            onChangeText={setPassword}
            editable={!isLoading}
          />
          {errors.password ? <Text style={styles.errorText}>{errors.password}</Text> : null}
        </View>

        {/* Botón de Login */}
        <TouchableOpacity
          style={styles.rememberRow}
          onPress={() => setRemember((current) => !current)}
          disabled={isLoading}
          activeOpacity={0.75}
        >
          <View style={[styles.checkbox, remember ? styles.checkboxChecked : null]}>
            {remember ? <Text style={styles.checkmark}>✓</Text> : null}
          </View>
          <Text style={styles.rememberText}>Recordarme en este dispositivo</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.button, isLoading ? styles.buttonDisabled : null]}
          onPress={handleLogin}
          disabled={isLoading}
          activeOpacity={0.8}
        >
          {isLoading ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Text style={styles.buttonText}>Ingresar</Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
    justifyContent: 'flex-start',
    paddingTop: 40,
  },
  content: {
    width: '100%',
    paddingHorizontal: 30,
    alignItems: 'center',
  },
  logoImage: {
    width: 250,
    height: 140,
    marginBottom: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 30,
    color: '#333',
    textAlign: 'center',
  },
  inputContainer: {
    width: '100%',
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#555',
    marginBottom: 8,
    marginLeft: 4,
  },
  input: {
    width: '100%',
    padding: 16,
    borderWidth: 1.5,
    borderColor: '#e0e0e0',
    borderRadius: 12,
    fontSize: 16,
    backgroundColor: '#fff',
    color: '#333',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  inputError: {
    borderColor: '#d32f2f',
    backgroundColor: '#ffebee',
  },
  errorText: {
    color: '#d32f2f',
    fontSize: 12,
    marginTop: 6,
    marginLeft: 4,
    fontWeight: '500',
  },
  button: {
    width: '100%',
    backgroundColor: '#1b5e20',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 10,
    shadowColor: '#1b5e20',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 5,
  },
  rememberRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: -4,
    marginBottom: 8,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderWidth: 1.5,
    borderColor: '#1b5e20',
    borderRadius: 5,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
    backgroundColor: '#fff',
  },
  checkboxChecked: {
    backgroundColor: '#1b5e20',
  },
  checkmark: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
    lineHeight: 18,
  },
  rememberText: {
    color: '#36513b',
    fontSize: 14,
    fontWeight: '600',
  },
  buttonDisabled: {
    backgroundColor: '#9e9e9e',
    shadowOpacity: 0,
    elevation: 0,
  },
  buttonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
    letterSpacing: 0.5,
  },
});
