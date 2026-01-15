import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  FlatList,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  Modal,
  Dimensions,
  Platform,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import NfcManager, { NfcTech, Ndef } from 'react-native-nfc-manager';
import LaboresOperadorService from '../../hooks/laboresOperadorService';
import MarcacionesService from '../../hooks/marcacionService';
import AuthService from '../../hooks/AuthService';
import UsuariosService from '../../hooks/Usuarios';

const { width: screenWidth } = Dimensions.get('window');

// Tipos
interface Labor {
  id_labor: number;
  labor: string;
  cod_cc?: string;
  nombre_cc?: string;
  id_usuario: number
}

interface RegistroItem {
  id_marcacion_labores?: number;
  nombre: string;
  role: string;
  entrada: string | null;
  salida: string | null;
  person_id?: number;
  entra?: number;
  sale?: number;
}

const LaboresScreen = () => {
  const [labores, setLabores] = useState<Labor[]>([]);
  const [laboresFiltradas, setLaboresFiltradas] = useState<Labor[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [userId, setUserId] = useState<number | null>(null);
  const [idSector, setIdSector] = useState<number | null>(null);
  const [nombreUsuario, setNombreUsuario] = useState<string | null>(null);
  const [personal, setPersonal] = useState<any[]>([]);

  // Estados del modal de labor
  const [modalVisible, setModalVisible] = useState(false);
  const [laborSeleccionada, setLaborSeleccionada] = useState<Labor | null>(null);
  const [registrosPorLabor, setRegistrosPorLabor] = useState<{ [key: string]: RegistroItem[] }>({});
  const [activeTab, setActiveTab] = useState<'entradas' | 'salidas'>('entradas');

  // Estados para el selector de fecha
  const [fechaSeleccionada, setFechaSeleccionada] = useState<string>(new Date().toISOString().split('T')[0]);
  const [fechaTemporalSeleccionada, setFechaTemporalSeleccionada] = useState<Date>(new Date());
  const [modalFechaVisible, setModalFechaVisible] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);

  // Estados para el buscador de personas
  const [busquedaPersona, setBusquedaPersona] = useState<string>('');

  // Nuevo estado para mapeo de centros de costo
  const [mapaCentrosCosto, setMapaCentrosCosto] = useState<{ [key: string]: string }>({});

  // Estados para NFC
  const [isReadingNfc, setIsReadingNfc] = useState(false);
  const [tipoMarcacion, setTipoMarcacion] = useState<'entrada' | 'salida' | null>(null);

  // Inicializar NFC Manager
  useEffect(() => {
    const initNfc = async () => {
      try {
        const supported = await NfcManager.isSupported();
        if (supported) {
          await NfcManager.start();
          console.log("NFC Manager inicializado correctamente");
        } else {
          console.log("NFC no está soportado en este dispositivo");
        }
      } catch (error) {
        console.warn("Error inicializando NFC:", error);
      }
    };

    initNfc();

    return () => {
      NfcManager.cancelTechnologyRequest().catch(() => { });
    };
  }, []);

  useEffect(() => {
    const init = async () => {
      const userData = await AuthService.getUserData();
      if (userData?.id_usuario) {
        // Usar el id_usuario real del usuario autenticado
        setUserId(userData.id_usuario);
        // Obtener id_sector del usuario si está disponible
        if (userData.id_sector) {
          setIdSector(userData.id_sector);
        }
        // Obtener username del usuario autenticado para mostrarlo
        if (userData.username) {
          setNombreUsuario(userData.username);
        } else if (userData.nombre_apellido) {
          // Si no hay username, usar nombre_apellido como alternativa
          setNombreUsuario(userData.nombre_apellido);
        }
        await cargarMapaCentrosCosto();
        await cargarPersonal();
        cargarLabores(userData.id_usuario, userData.id_sector);
      } else {
        Alert.alert('Error', 'No se encontró usuario autenticado');
      }
    };
    init();
  }, []);

  useEffect(() => {
    if (fechaSeleccionada && laborSeleccionada) {
      cargarMarcacionesBackend(fechaSeleccionada);
    }
  }, [fechaSeleccionada, laborSeleccionada]);

  // Actualización automática de fecha sin necesidad de cerrar sesión
  useEffect(() => {
    const checkDateChange = () => {
      const now = new Date();
      const hour = now.getHours();

      // Solo verificar entre 23:00 y 01:00 (horario crítico de cambio de día)
      if (hour === 23 || hour === 0) {
        const newDate = now.toISOString().split('T')[0];
        if (newDate !== fechaSeleccionada) {
          console.log('📅 Fecha actualizada automáticamente:', newDate);
          setFechaSeleccionada(newDate);
        }
      }
    };

    // Verificar cada 30 segundos
    const interval = setInterval(checkDateChange, 30000);

    // Verificar inmediatamente al montar el componente
    checkDateChange();

    return () => clearInterval(interval);
  }, [fechaSeleccionada]);

  const cargarMapaCentrosCosto = async () => {
    try {
      const result = await MarcacionesService.getMarcacionesLaboresAdmin();

      if (result.success && result.data?.marcaciones) {
        const mapa: { [key: string]: string } = {};

        result.data.marcaciones.forEach((marcacion: any) => {
          if (marcacion.cod_cc && marcacion.nombre_cc) {
            mapa[marcacion.cod_cc] = marcacion.nombre_cc;
          }
        });

        setMapaCentrosCosto(mapa);
      }
    } catch (error) {
      console.error('Error al cargar mapa de centros de costo:', error);
    }
  };

  const cargarPersonal = async () => {
    try {
      const result = await UsuariosService.getPersonal();
      if (result.success && Array.isArray(result.personal)) {
        setPersonal(result.personal);
        console.log('✅ Personal cargado:', result.personal.length, 'personas');
      } else {
        console.error('Error al cargar personal');
        setPersonal([]);
      }
    } catch (error) {
      console.error('Error al cargar personal:', error);
      setPersonal([]);
    }
  };

  const cargarLabores = async (id_usuario: number, id_sector: number | null = null) => {
    try {
      setLoading(true);

      const result = await LaboresOperadorService.getLaboresPorUsuario(id_usuario, id_sector as any);

      if (result.success && Array.isArray(result.labores)) {
        console.log('✅ Labores recibidas:', result.labores);

        setLabores(result.labores);
        setLaboresFiltradas(result.labores);
      } else {
        console.error('Error al cargar labores:', result.message);
        Alert.alert('Error', 'No se pudieron cargar las labores');
        setLabores([]);
        setLaboresFiltradas([]);
      }
    } catch (error) {
      console.error('Error al cargar labores:', error);
      Alert.alert('Error', 'Error al conectar con el servidor');
      setLabores([]);
      setLaboresFiltradas([]);
    } finally {
      setLoading(false);
    }
  };

  const cargarMarcacionesBackend = async (fechaFiltrada: string) => {
    try {
      // Validar que haya un usuario seleccionado
      if (!userId) {
        setRegistrosPorLabor({});
        return;
      }

      // Usar la función con filtro de fecha y usuario del operador
      const result = await MarcacionesService.getMarcacionesLaboresAdminWithDateFilter(
        fechaFiltrada as any,
        userId as any
      );

      if (result.success) {
        const marcaciones = result.data?.marcaciones || [];

        // Filtrar por id_usuario del operador y por labor/centro de costo
        const marcacionesFiltradas = marcaciones.filter((m: any) => {
          const fechaBD = m.fecha_marcacion?.substring(0, 10);
          const laborCoincide = laborSeleccionada &&
            (m.id_labor === laborSeleccionada.id_labor || m.labor === laborSeleccionada.labor);
          const ccCoincide = laborSeleccionada && m.cod_cc === laborSeleccionada.cod_cc;
          // Filtrar por id_usuario del operador (solo marcaciones de su sector)
          const usuarioCoincide = m.id_usuario === userId;
          return fechaBD === fechaFiltrada && laborCoincide && ccCoincide && usuarioCoincide;
        });

        const nuevoRegistrosPorLabor: { [key: string]: RegistroItem[] } = {};
        marcacionesFiltradas.forEach((m: any) => {
          const clave = `${m.cod_cc}|${m.labor}`;
          if (!nuevoRegistrosPorLabor[clave]) nuevoRegistrosPorLabor[clave] = [];
          nuevoRegistrosPorLabor[clave].push({
            id_marcacion_labores: m.id_marcacion_labores,
            nombre: m.full_name,
            role: m.labor,
            entrada: m.entra ? formatHora(m.hora_entrada) : null,
            salida: m.sale ? formatHora(m.hora_salida) : null,
            person_id: m.person_id,
            entra: m.entra,
            sale: m.sale,
          });
        });
        setRegistrosPorLabor(nuevoRegistrosPorLabor);
      }
    } catch (error) {
      console.error('Error al cargar marcaciones:', error);
      Alert.alert('Error', 'No se pudieron cargar las marcaciones');
    }
  };

  const filtrarLabores = (texto: string) => {
    setSearchQuery(texto);
    const textoLower = texto.toLowerCase();

    const filtradas = labores.filter(labor => {
      const laborText = labor.labor?.toLowerCase() || '';
      const codCcText = labor.cod_cc?.toLowerCase() || '';
      const nombreCcText = labor.nombre_cc?.toLowerCase() || '';
      return laborText.includes(textoLower) ||
        codCcText.includes(textoLower) ||
        nombreCcText.includes(textoLower);
    });

    setLaboresFiltradas(filtradas);
    console.log(`🔍 Filtradas ${filtradas.length} labores de ${labores.length} total`);
  };

  const formatHora = (datetime: string | null): string => {
    if (!datetime) return '';
    if (datetime.match(/^\d{2}:\d{2}$/)) return datetime;

    const fecha = new Date(datetime.includes('T') ? datetime : `1970-01-01T${datetime}`);
    const horas = String(fecha.getHours()).padStart(2, '0');
    const minutos = String(fecha.getMinutes()).padStart(2, '0');
    return `${horas}:${minutos}`;
  };

  const formatTime = (date: Date): string => {
    const horas = String(date.getHours()).padStart(2, '0');
    const minutos = String(date.getMinutes()).padStart(2, '0');
    return `${horas}:${minutos}`;
  };

  const formatFecha = (fechaIso: string): string => {
    const [anio, mes, dia] = fechaIso.split('-');
    return `${dia}/${mes}/${anio}`;
  };

  const obtenerClaveLabor = (labor: Labor): string => `${labor.cod_cc}|${labor.labor}`;

  const abrirModal = async (labor: Labor) => {
    setLaborSeleccionada(labor);
    setModalVisible(true);
    await cargarMarcacionesBackend(fechaSeleccionada);
  };

  const cerrarModal = () => {
    setModalVisible(false);
    setLaborSeleccionada(null);
    setRegistrosPorLabor({});
    setBusquedaPersona('');
    setIsReadingNfc(false);
    setTipoMarcacion(null);
    NfcManager.cancelTechnologyRequest().catch(() => { });
  };

  const abrirModalFecha = () => {
    setFechaTemporalSeleccionada(new Date(fechaSeleccionada + 'T00:00:00'));
    setModalFechaVisible(true);
  };

  const onFechaTemporalChange = (event: any, selectedDate?: Date) => {
    setShowDatePicker(false);
    if (selectedDate) setFechaTemporalSeleccionada(selectedDate);
  };

  const confirmarFecha = () => {
    const fechaISO = fechaTemporalSeleccionada.toISOString().split('T')[0];
    setFechaSeleccionada(fechaISO);
    setModalFechaVisible(false);
    cargarMarcacionesBackend(fechaISO);
  };

  // Función para marcar ENTRADA con NFC
  const marcarEntradaNFC = async () => {
    try {
      setIsReadingNfc(true);
      setTipoMarcacion('entrada');

      const supported = await NfcManager.isSupported();
      if (!supported) {
        Alert.alert("NFC no disponible", "Este dispositivo no soporta NFC o está deshabilitado");
        setIsReadingNfc(false);
        setTipoMarcacion(null);
        return;
      }

      const enabled = await NfcManager.isEnabled();
      if (!enabled) {
        Alert.alert("NFC deshabilitado", "Por favor, habilita NFC en la configuración de tu dispositivo");
        setIsReadingNfc(false);
        setTipoMarcacion(null);
        return;
      }

      console.log('Iniciando lectura NFC para entrada...');

      await NfcManager.requestTechnology(NfcTech.Ndef);
      const tag = await NfcManager.getTag();

      if (tag && tag.ndefMessage && tag.ndefMessage.length > 0) {
        const ndefRecord = tag.ndefMessage[0];
        const payload = ndefRecord.payload;

        if (payload && payload.length > 0) {
          const languageCodeLength = payload[0] & 0x3F;
          const textBytes = payload.slice(1 + languageCodeLength);
          const personIdStr = String.fromCharCode(...textBytes);
          const personId = Number(personIdStr);

          console.log('Person ID leído:', personId);

          const persona = personal.find((p: any) => p.person_id === personId);

          if (!persona) {
            await NfcManager.cancelTechnologyRequest();
            setIsReadingNfc(false);
            setTipoMarcacion(null);
            Alert.alert('Error', `No se encontró la persona con ID ${personId}`);
            return;
          }

          console.log('✅ Persona encontrada:', persona.full_name);

          // NOTA: Se removió la validación local de entrada sin salida
          // El backend ahora maneja esto automáticamente, cerrando la entrada anterior si existe

          const ahora = new Date();
          const marcacion = {
            person_id: personId,
            id_labor: laborSeleccionada!.id_labor,
            cod_cc: laborSeleccionada!.cod_cc,
            id_usuario: laborSeleccionada!.id_usuario,
            fecha_marcacion: ahora.toISOString().split('T')[0],
            entra: 1,
            sale: 0,
            hora_entrada: formatTime(ahora),
            hora_salida: null,
            estado: 1,
            full_name: persona.full_name,
            labor: laborSeleccionada!.labor
          };

          console.log('Guardando entrada:', marcacion);

          // Confirmación opcional antes de enviar
          Alert.alert(
            'Usted va a marcar entrada con las siguientes credenciales:',
            `Nombre: ${persona.full_name}\nLabor: ${laborSeleccionada!.labor}\nFecha: ${marcacion.fecha_marcacion}\nHora: ${marcacion.hora_entrada}`,
            [
              {
                text: 'Continuar',
                onPress: async () => {
                  try {
                    const result = await MarcacionesService.addMarcacionOperador(marcacion);
                    await NfcManager.cancelTechnologyRequest();
                    setIsReadingNfc(false);
                    setTipoMarcacion(null);

                    if (result.success) {
                      // Verificar si hubo cierre automático de labor anterior
                      if (result.data?.auto_closed) {
                        const closed = result.data.auto_closed;
                        Alert.alert(
                          '⚠️ Labor Anterior Cerrada Automáticamente',
                          `Se cerró automáticamente tu entrada en:\n\n` +
                          `📋 Labor: ${closed.labor}\n` +
                          `🏢 Centro de Costo: ${closed.nombre_cc}\n` +
                          `🕐 Entrada: ${closed.hora_entrada}\n` +
                          `🕑 Salida: ${closed.hora_salida}\n` +
                          `⏱️ Tiempo trabajado: ${closed.tiempo}\n\n` +
                          `✅ Se marcó tu entrada en ${laborSeleccionada!.labor}`,
                          [{ text: 'Entendido' }]
                        );
                      }

                      await cargarMarcacionesBackend(fechaSeleccionada);
                      setActiveTab('entradas');

                      // Solo mostrar éxito si NO hubo cierre automático (para no duplicar alertas)
                      if (!result.data?.auto_closed) {
                        Alert.alert('Éxito', 'Entrada registrada correctamente', [{ text: 'OK' }]);
                      }
                    } else {
                      Alert.alert('Error del servidor', `Mensaje: ${result.message || 'No se pudo guardar'}\n\nDatos enviados:\n${JSON.stringify(marcacion, null, 2)}`);
                    }
                  } catch (error: any) {
                    Alert.alert('Error de red', `Error: ${error.message}\n\nURL: ${MarcacionesService.baseUrl}/marcacion/add_marcacion_labores_operador`);
                  }
                }
              },
              {
                text: 'Cancelar',
                style: 'cancel',
                onPress: async () => {
                  await NfcManager.cancelTechnologyRequest().catch(() => { });
                  setIsReadingNfc(false);
                  setTipoMarcacion(null);
                }
              }
            ]
          );

        } else {
          await NfcManager.cancelTechnologyRequest();
          setIsReadingNfc(false);
          setTipoMarcacion(null);
          Alert.alert('Error', 'Esta pulsera no tiene un Person ID vinculado');
        }
      }

    } catch (error) {
      console.warn('Error en marcar entrada:', error);

      let errorMessage = 'No se pudo leer la pulsera. ';
      if (error instanceof Error) {
        if (error.message.includes('cancelled')) {
          errorMessage += 'Lectura cancelada.';
        } else if (error.message.includes('timeout')) {
          errorMessage += 'Tiempo de espera agotado.';
        } else {
          errorMessage += error.message;
        }
      }

      Alert.alert('Error', errorMessage);
      await NfcManager.cancelTechnologyRequest().catch(() => { });
      setIsReadingNfc(false);
      setTipoMarcacion(null);
    }
  };


  // Función para marcar SALIDA con NFC
  const marcarSalidaNFC = async () => {
    try {
      setIsReadingNfc(true);
      setTipoMarcacion('salida');

      const supported = await NfcManager.isSupported();
      if (!supported) {
        Alert.alert("NFC no disponible", "Este dispositivo no soporta NFC o está deshabilitado");
        setIsReadingNfc(false);
        setTipoMarcacion(null);
        return;
      }

      const enabled = await NfcManager.isEnabled();
      if (!enabled) {
        Alert.alert("NFC deshabilitado", "Por favor, habilita NFC en la configuración de tu dispositivo");
        setIsReadingNfc(false);
        setTipoMarcacion(null);
        return;
      }

      console.log('Iniciando lectura NFC para salida...');

      await NfcManager.requestTechnology(NfcTech.Ndef);
      const tag = await NfcManager.getTag();

      if (tag && tag.ndefMessage && tag.ndefMessage.length > 0) {
        const ndefRecord = tag.ndefMessage[0];
        const payload = ndefRecord.payload;

        if (payload && payload.length > 0) {
          const languageCodeLength = payload[0] & 0x3F;
          const textBytes = payload.slice(1 + languageCodeLength);
          const personIdStr = String.fromCharCode(...textBytes);
          const personId = Number(personIdStr);

          console.log('Person ID leído:', personId);

          // Buscar la persona en el array de personal
          const persona = personal.find((p: any) => p.person_id === personId);

          if (!persona) {
            await NfcManager.cancelTechnologyRequest();
            setIsReadingNfc(false);
            setTipoMarcacion(null);
            Alert.alert('Error', `No se encontró la persona con ID ${personId}`);
            return;
          }

          console.log('✅ Persona encontrada:', persona.full_name);

          // Preparar la marcación de salida EXACTAMENTE como Ionic
          const ahora = new Date();
          const marcacion = {
            person_id: personId,
            id_labor: laborSeleccionada!.id_labor,
            cod_cc: laborSeleccionada!.cod_cc,
            id_usuario: laborSeleccionada!.id_usuario,
            fecha_marcacion: ahora.toISOString().split('T')[0],
            entra: 0,
            sale: 1,
            hora_entrada: null,
            hora_salida: formatTime(ahora),
            estado: 1,
            full_name: persona.full_name,
            labor: laborSeleccionada!.labor
          };

          console.log('Guardando salida:', marcacion);

          // Mostrar datos que se van a enviar
          Alert.alert(
            'Usted va a marcar salida con las siguientes credenciales:',
            `Nombre: ${persona.full_name}\nLabor: ${laborSeleccionada!.labor}\nFecha: ${marcacion.fecha_marcacion}\nHora: ${marcacion.hora_salida}`,
            [
              {
                text: 'Continuar',
                onPress: async () => {
                  try {
                    const result = await MarcacionesService.addMarcacionOperador(marcacion);

                    await NfcManager.cancelTechnologyRequest();
                    setIsReadingNfc(false);
                    setTipoMarcacion(null);

                    if (result.success) {
                      await cargarMarcacionesBackend(fechaSeleccionada);
                      setActiveTab('salidas');
                      Alert.alert('Éxito', 'Salida registrada correctamente', [{ text: 'OK' }]);
                    } else {
                      Alert.alert('Error del servidor', `Mensaje: ${result.message || 'No se pudo guardar'}\n\nDatos enviados:\n${JSON.stringify(marcacion, null, 2)}`);
                    }
                  } catch (error: any) {
                    Alert.alert('Error de red', `Error: ${error.message}\n\nURL: ${MarcacionesService.baseUrl}/marcacion/add_marcacion_labores_operador`);
                  }
                }
              },
              {
                text: 'Cancelar',
                style: 'cancel',
                onPress: () => {
                  setIsReadingNfc(false);
                  setTipoMarcacion(null);
                }
              }
            ]
          );
        }
      } else {
        await NfcManager.cancelTechnologyRequest();
        setIsReadingNfc(false);
        setTipoMarcacion(null);
        Alert.alert('Error', 'Esta pulsera no tiene un Person ID vinculado');
      }

    } catch (error) {
      console.warn('Error en marcar salida:', error);

      let errorMessage = 'No se pudo leer la pulsera. ';
      if (error instanceof Error) {
        if (error.message.includes('cancelled')) {
          errorMessage += 'Lectura cancelada.';
        } else if (error.message.includes('timeout')) {
          errorMessage += 'Tiempo de espera agotado.';
        } else {
          errorMessage += error.message;
        }
      }

      Alert.alert('Error', errorMessage);
      await NfcManager.cancelTechnologyRequest().catch(() => { });
      setIsReadingNfc(false);
      setTipoMarcacion(null);
    }
  };

  const getEntradas = (): RegistroItem[] => {
    if (!laborSeleccionada) return [];
    const clave = obtenerClaveLabor(laborSeleccionada);
    const registros = registrosPorLabor[clave]?.filter(r => r.entrada) || [];

    if (busquedaPersona.trim()) {
      return registros.filter(registro =>
        registro.nombre.toLowerCase().includes(busquedaPersona.toLowerCase())
      );
    }

    return registros;
  };

  const getSalidas = (): RegistroItem[] => {
    if (!laborSeleccionada) return [];
    const clave = obtenerClaveLabor(laborSeleccionada);
    const registros = registrosPorLabor[clave]?.filter(r => r.salida) || [];

    if (busquedaPersona.trim()) {
      return registros.filter(registro =>
        registro.nombre.toLowerCase().includes(busquedaPersona.toLowerCase())
      );
    }

    return registros;
  };

  const renderLaborCard = ({ item }: { item: Labor }) => {
    return (
      <TouchableOpacity
        style={styles.card}
        onPress={() => abrirModal(item)}
        activeOpacity={0.7}
      >
        <View style={styles.cardContent}>
          <Text style={styles.cardTitle}>{item.labor || 'Sin nombre'}</Text>
          {item.nombre_cc ? (
            <Text style={styles.cardSubtitle}>{item.nombre_cc}</Text>
          ) : (
            <Text style={styles.cardSubtitle}>Centro de costo: {item.cod_cc || 'No disponible'}</Text>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  const renderRegistroEntrada = ({ item, index }: { item: RegistroItem, index: number }) => (
    <View style={styles.registroCard}>
      <Text style={styles.nombreTrabajador}>{item.nombre}</Text>
      <View style={styles.horarioRow}>
        <View style={styles.horarioInfo}>
          <Text style={styles.horarioLabel}>Entrada:</Text>
          <Text style={styles.horarioTexto}>{item.entrada}</Text>
        </View>
      </View>
    </View>
  );

  const renderRegistroSalida = ({ item, index }: { item: RegistroItem, index: number }) => (
    <View style={styles.registroCard}>
      <Text style={styles.nombreTrabajador}>{item.nombre}</Text>
      <View style={styles.horarioRow}>
        <View style={styles.horarioInfo}>
          <Text style={styles.horarioLabel}>Salida:</Text>
          <Text style={styles.horarioTexto}>{item.salida}</Text>
        </View>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#007AFF" />

      <View style={styles.header}>
        <Text style={styles.headerTitle}>Buscar Labores</Text>
      </View>

      <View style={styles.searchContainer}>
        <TextInput
          style={styles.searchInput}
          placeholder="Buscar labores..."
          value={searchQuery}
          onChangeText={filtrarLabores}
          placeholderTextColor="#999"
        />
      </View>

      <View style={styles.content}>
        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#007AFF" />
            <Text style={styles.loadingText}>Cargando labores...</Text>
          </View>
        ) : (
          <>
            <View style={styles.resultsInfo}>
              <Text style={styles.resultsText}>
                {searchQuery
                  ? `${laboresFiltradas.length} resultado${laboresFiltradas.length !== 1 ? 's' : ''}`
                  : `${labores.length} labor${labores.length !== 1 ? 'es' : ''} disponible${labores.length !== 1 ? 's' : ''}${nombreUsuario ? ` - ${nombreUsuario}` : ''}`}
              </Text>
            </View>

            <FlatList
              data={laboresFiltradas}
              renderItem={renderLaborCard}
              keyExtractor={(item: Labor) => `${item.id_labor}-${item.cod_cc}` || Math.random().toString()}
              contentContainerStyle={styles.listContainer}
              showsVerticalScrollIndicator={false}
              ListEmptyComponent={
                <View style={styles.emptyContainer}>
                  <Text style={styles.emptyText}>
                    {searchQuery ? 'No se encontraron labores' : 'No hay labores disponibles'}
                  </Text>
                  {searchQuery && (
                    <Text style={styles.emptySubtext}>
                      Intenta con otros términos de búsqueda
                    </Text>
                  )}
                </View>
              }
            />
          </>
        )}
      </View>

      {/* Modal de marcaciones */}
      <Modal
        animationType="slide"
        transparent={false}
        visible={modalVisible}
        onRequestClose={cerrarModal}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>
              {laborSeleccionada?.labor}
            </Text>
            <TouchableOpacity onPress={cerrarModal} style={styles.closeButton}>
              <Text style={styles.closeButtonText}>✕</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.fechaSelector}>
            <Text style={styles.fechaLabel}>
              Fecha: {formatFecha(fechaSeleccionada)}
            </Text>
          </View>
          {/* Buscador de personas */}
          <View style={styles.buscadorPersonaContainer}>
            <TextInput
              style={styles.buscadorPersonaInput}
              placeholder="Buscar por nombre de persona..."
              value={busquedaPersona}
              onChangeText={setBusquedaPersona}
              placeholderTextColor="#999"
            />
            {busquedaPersona.length > 0 && (
              <TouchableOpacity
                style={styles.limpiarBusquedaButton}
                onPress={() => setBusquedaPersona('')}
              >
                <Text style={styles.limpiarBusquedaText}>✕</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Botones de marcación NFC */}
          <View style={styles.botonesNfcContainer}>
            <TouchableOpacity
              style={[
                styles.botonNfc,
                styles.botonEntrada,
                isReadingNfc && tipoMarcacion !== 'entrada' && styles.botonDisabled
              ]}
              onPress={marcarEntradaNFC}
              disabled={isReadingNfc}
            >
              {isReadingNfc && tipoMarcacion === 'entrada' ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Text style={styles.botonNfcText}> Marcar Entrada</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.botonNfc,
                styles.botonSalida,
                isReadingNfc && tipoMarcacion !== 'salida' && styles.botonDisabled
              ]}
              onPress={marcarSalidaNFC}
              disabled={isReadingNfc}
            >
              {isReadingNfc && tipoMarcacion === 'salida' ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Text style={styles.botonNfcText}> Marcar Salida</Text>
              )}
            </TouchableOpacity>
          </View>

          {isReadingNfc && (
            <View style={styles.nfcReadingBanner}>
              <Text style={styles.nfcReadingText}>
                🔍 Acerca la pulsera al dispositivo...
              </Text>
            </View>
          )}

          <View style={styles.tabContainer}>
            <View style={styles.tabHeaders}>
              <TouchableOpacity
                style={[
                  styles.tabHeader,
                  activeTab === 'entradas' && styles.tabHeaderActive,
                ]}
                onPress={() => setActiveTab('entradas')}
              >
                <Text
                  style={[
                    styles.tabHeaderText,
                    activeTab === 'entradas' && styles.tabHeaderTextActive,
                  ]}
                >
                  Entradas ({getEntradas().length})
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.tabHeader,
                  activeTab === 'salidas' && styles.tabHeaderSalida,
                ]}
                onPress={() => setActiveTab('salidas')}
              >
                <Text
                  style={[
                    styles.tabHeaderText,
                    activeTab === 'salidas' && styles.tabHeaderTextActive,
                  ]}
                >
                  Salidas ({getSalidas().length})
                </Text>
              </TouchableOpacity>
            </View>

            <View style={styles.tabContent}>
              {activeTab === 'entradas' ? (
                <FlatList
                  data={getEntradas()}
                  keyExtractor={(item, index) => `entrada-${item.person_id}-${index}`}
                  renderItem={renderRegistroEntrada}
                  ListEmptyComponent={
                    <Text style={styles.emptyTabText}>
                      No hay entradas registradas para esta fecha
                    </Text>
                  }
                  showsVerticalScrollIndicator={false}
                />
              ) : (
                <FlatList
                  data={getSalidas()}
                  keyExtractor={(item, index) => `salida-${item.person_id}-${index}`}
                  renderItem={renderRegistroSalida}
                  ListEmptyComponent={
                    <Text style={styles.emptyTabText}>
                      No hay salidas registradas para esta fecha
                    </Text>
                  }
                  showsVerticalScrollIndicator={false}
                />
              )}
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal para selector de fecha */}
      <Modal
        animationType="slide"
        transparent
        visible={modalFechaVisible}
        onRequestClose={() => setModalFechaVisible(false)}
      >
        <View style={styles.modalFechaOverlay}>
          <View style={styles.modalFechaContainer}>
            <View style={styles.modalFechaHeader}>
              <Text style={styles.modalFechaTitle}>Seleccionar Fecha</Text>
            </View>
            <View style={styles.modalFechaContent}>
              <Text style={styles.fechaInstruccion}>
                Selecciona la fecha que deseas consultar
              </Text>
              <TouchableOpacity
                style={styles.datePickerButton}
                onPress={() => setShowDatePicker(true)}
              >
                <Text style={styles.datePickerButtonText}>
                  {formatFecha(
                    fechaTemporalSeleccionada.toISOString().split('T')[0]
                  )}
                </Text>
              </TouchableOpacity>
              {showDatePicker && (
                <DateTimePicker
                  value={fechaTemporalSeleccionada}
                  mode="date"
                  display="default"
                  onChange={onFechaTemporalChange}
                />
              )}
              <View style={styles.modalFechaButtons}>
                <TouchableOpacity
                  style={[styles.modalFechaButton, styles.cancelButton]}
                  onPress={() => setModalFechaVisible(false)}
                >
                  <Text style={styles.cancelButtonText}>Cancelar</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.modalFechaButton, styles.confirmButton]}
                  onPress={confirmarFecha}
                >
                  <Text style={styles.confirmButtonText}>Confirmar</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f5' },
  header: {
    backgroundColor: '#007c53ff',
    paddingVertical: 16,
    paddingHorizontal: 20,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
  headerTitle: { fontSize: 20, fontWeight: 'bold', color: '#fff', textAlign: 'center' },
  searchContainer: { backgroundColor: '#007c53ff', paddingHorizontal: 20, paddingBottom: 16 },
  searchInput: {
    backgroundColor: '#fff',
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    elevation: 2,
  },
  content: { flex: 1 },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { marginTop: 16, fontSize: 16, color: '#666' },
  resultsInfo: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  resultsText: { fontSize: 14, color: '#666', fontWeight: '500' },
  listContainer: { padding: 20 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    marginBottom: 12,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  cardContent: { padding: 16 },
  cardTitle: { fontSize: 18, fontWeight: 'bold', color: '#333', marginBottom: 4 },
  cardSubtitle: { fontSize: 14, color: '#666', fontStyle: 'italic' },
  emptyContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 60 },
  emptyText: { fontSize: 18, color: '#999', textAlign: 'center', marginBottom: 8 },
  emptySubtext: { fontSize: 14, color: '#ccc', textAlign: 'center' },

  // Estilos del modal
  modalContainer: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  modalHeader: {
    backgroundColor: '#1b5e20',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 15,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
  modalTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
    flex: 1,
    textAlign: 'center',
  },
  closeButton: {
    padding: 5,
  },
  closeButtonText: {
    color: '#fff',
    fontSize: 20,
    fontWeight: 'bold',
  },
  fechaSelector: {
    backgroundColor: '#fff',
    margin: 15,
    marginBottom: 10,
    padding: 15,
    borderRadius: 8,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  fechaLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    textAlign: 'center',
  },
  buscadorPersonaContainer: {
    backgroundColor: '#fff',
    marginHorizontal: 15,
    marginBottom: 10,
    borderRadius: 8,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    flexDirection: 'row',
    alignItems: 'center',
  },
  buscadorPersonaInput: {
    flex: 1,
    paddingHorizontal: 15,
    paddingVertical: 12,
    fontSize: 16,
    color: '#333',
  },
  limpiarBusquedaButton: {
    padding: 10,
    marginRight: 5,
  },
  limpiarBusquedaText: {
    color: '#666',
    fontSize: 16,
    fontWeight: 'bold',
  },
  // Botones NFC
  botonesNfcContainer: {
    flexDirection: 'row',
    paddingHorizontal: 15,
    gap: 10,
    marginBottom: 0.5,
  },
  botonNfc: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
    minHeight: 50,
  },
  botonEntrada: {
    backgroundColor: '#2e7d32',
  },
  botonSalida: {
    backgroundColor: '#c62828',
  },
  botonDisabled: {
    opacity: 0.5,
  },
  botonNfcText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: 'bold',
  },
  nfcReadingBanner: {
    backgroundColor: '#e3f2fd',
    marginHorizontal: 15,
    marginBottom: 10,
    padding: 12,
    borderRadius: 8,
    borderLeftWidth: 4,
    borderLeftColor: '#2196F3',
  },
  nfcReadingText: {
    color: '#1565c0',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  tabContainer: {
    flex: 1,
    margin: 15,
  },
  tabHeaders: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 8,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  tabHeader: {
    flex: 1,
    paddingVertical: 15,
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  tabHeaderActive: {
    backgroundColor: '#1b5e20',
    borderTopLeftRadius: 8,
    borderBottomLeftRadius: 8,
  },
  tabHeaderSalida: {
    backgroundColor: '#d32f2f',
    borderTopRightRadius: 8,
    borderBottomRightRadius: 8,
  },
  tabHeaderText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#666',
  },
  tabHeaderTextActive: {
    color: '#fff',
  },
  tabContent: {
    flex: 1,
    backgroundColor: '#fff',
    marginTop: 10,
    borderRadius: 8,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  registroCard: {
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  nombreTrabajador: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 8,
  },
  horarioRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  horarioInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  horarioLabel: {
    fontSize: 14,
    color: '#666',
    marginRight: 8,
  },
  horarioTexto: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1b5e20',
  },
  emptyTabText: {
    textAlign: 'center',
    color: '#999',
    fontSize: 16,
    padding: 40,
  },

  // Modal de fecha
  modalFechaOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalFechaContainer: {
    backgroundColor: '#fff',
    borderRadius: 15,
    width: screenWidth * 0.85,
    maxHeight: '70%',
  },
  modalFechaHeader: {
    backgroundColor: '#1b5e20',
    paddingVertical: 15,
    paddingHorizontal: 20,
    borderTopLeftRadius: 15,
    borderTopRightRadius: 15,
  },
  modalFechaTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  modalFechaContent: {
    padding: 20,
  },
  fechaInstruccion: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    marginBottom: 20,
  },
  datePickerButton: {
    backgroundColor: '#f5f5f5',
    padding: 15,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#ddd',
    marginBottom: 20,
  },
  datePickerButtonText: {
    fontSize: 16,
    color: '#333',
    textAlign: 'center',
    fontWeight: '500',
  },
  modalFechaButtons: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  modalFechaButton: {
    paddingVertical: 12,
    paddingHorizontal: 30,
    borderRadius: 8,
    minWidth: 100,
  },
  cancelButton: {
    backgroundColor: '#f44336',
  },
  confirmButton: {
    backgroundColor: '#1b5e20',
  },
  cancelButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  confirmButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
    textAlign: 'center',
  },
});

export default LaboresScreen;