// app/login.tsx
import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, ActivityIndicator } from 'react-native';
import { router } from 'expo-router';
import { useAuth } from '../hooks/useAuth';

export default function LoginScreen() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({ username: '', password: '' });
  
  const { login, isLoading } = useAuth();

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
      const result = await login(username, password);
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
      <Text style={styles.title}>Iniciar Sesión</Text>
      
      {/* Campo Usuario */}
      <View style={styles.inputContainer}>
        <TextInput
          style={[styles.input, errors.username ? styles.inputError : null]}
          placeholder="Usuario"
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
        <TextInput
          style={[styles.input, errors.password ? styles.inputError : null]}
          placeholder="Contraseña"
          secureTextEntry
          value={password}
          onChangeText={setPassword}
          editable={!isLoading}
        />
        {errors.password ? <Text style={styles.errorText}>{errors.password}</Text> : null}
      </View>

      {/* Botón de Login */}
      <TouchableOpacity
        style={[styles.button, isLoading ? styles.buttonDisabled : null]}
        onPress={handleLogin}
        disabled={isLoading}
      >
        {isLoading ? (
          <ActivityIndicator size="small" color="#fff" />
        ) : (
          <Text style={styles.buttonText}>Ingresar</Text>
        )}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    backgroundColor: '#f5f5f5',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 30,
    color: '#333',
  },
  inputContainer: {
    width: '100%',
    marginBottom: 15,
  },
  input: {
    width: '100%',
    padding: 15,
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    fontSize: 16,
    backgroundColor: '#fff',
  },
  inputError: {
    borderColor: '#ff4444',
  },
  errorText: {
    color: '#ff4444',
    fontSize: 12,
    marginTop: 5,
    marginLeft: 5,
  },
  button: {
    width: '100%',
    backgroundColor: '#007AFF',
    padding: 15,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 10,
  },
  buttonDisabled: {
    backgroundColor: '#ccc',
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
});