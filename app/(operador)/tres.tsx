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
  AppState,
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
  id_usuario: number;
  id_sector?: number | null;
  id_sector_rendimiento?: number | null;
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
  cod_cc?: string;
  laborNombre?: string;
}

/** Fecha civil local en YYYY-MM-DD (evita desfases por UTC de toISOString). */
function formatLocalDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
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
  const [registrosFlat, setRegistrosFlat] = useState<RegistroItem[]>([]); // Lista plana — sin mapas de claves
  const [activeTab, setActiveTab] = useState<'entradas' | 'salidas'>('entradas');

  // Estados para Escaneo Continuo
  const [scannedPeople, setScannedPeople] = useState<any[]>([]);
  const [scanningMessage, setScanningMessage] = useState<string>('');
  const [inactivityTimer, setInactivityTimer] = useState<any>(null);
  const [scanningModalVisible, setScanningModalVisible] = useState(false);
  const [inactivityCountdown, setInactivityCountdown] = useState(30);
  const [isSaving, setIsSaving] = useState(false);
  const countdownRef = React.useRef<any>(null);
  const scanLoopRef = React.useRef<boolean>(false);
  const pendingScansRef = React.useRef<any[]>([]); // Buffer transaccional en memoria

  // Estados para el selector de fecha
  const [fechaSeleccionada, setFechaSeleccionada] = useState<string>(() => formatLocalDateKey(new Date()));
  const [fechaTemporalSeleccionada, setFechaTemporalSeleccionada] = useState<Date>(new Date());
  const [modalFechaVisible, setModalFechaVisible] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  /** Si es true, la fecha sigue el "hoy" local (cambio de día y vuelta a primer plano). Si el usuario elige otra fecha en el modal, pasa a false. */
  const seguimientoAutomaticoDiaRef = React.useRef(true);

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
        const sectorAsignado = userData.id_sector_rendimiento || userData.id_sector || null;
        if (sectorAsignado) {
          setIdSector(sectorAsignado);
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
        cargarLabores(userData.id_usuario, userData.id_sector || null, userData.id_sector_rendimiento || null);
      } else {
        Alert.alert('Error', 'No se encontró usuario autenticado');
      }
    };
    init();
  }, []);

  useEffect(() => {
    if (fechaSeleccionada && laborSeleccionada) {
      cargarMarcacionesBackend(fechaSeleccionada, laborSeleccionada);
    }
  }, [fechaSeleccionada, laborSeleccionada]);

  // Actualización automática de fecha (hoy local) sin cerrar la pantalla; refuerzo al volver a primer plano
  useEffect(() => {
    const sincronizarDiaHoySiCorresponde = () => {
      if (!seguimientoAutomaticoDiaRef.current) return;
      const hoy = formatLocalDateKey(new Date());
      setFechaSeleccionada((prev) => (prev === hoy ? prev : hoy));
    };

    sincronizarDiaHoySiCorresponde();
    const interval = setInterval(sincronizarDiaHoySiCorresponde, 30000);

    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        sincronizarDiaHoySiCorresponde();
      }
    });

    return () => {
      clearInterval(interval);
      sub.remove();
    };
  }, []);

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

  const cargarLabores = async (id_usuario: number, id_sector: number | null = null, id_sector_rendimiento: number | null = null) => {
    try {
      setLoading(true);

      const result = await LaboresOperadorService.getLaboresPorUsuario(id_usuario, id_sector as any, id_sector_rendimiento as any);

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

  const cargarMarcacionesBackend = async (fechaFiltrada: string, laborParam?: Labor | null) => {
    // Usar laborParam si se pasa explícitamente, sino usar el estado actual
    const laborActual = laborParam !== undefined ? laborParam : laborSeleccionada;
    try {
      if (!userId) {
        setRegistrosFlat([]);
        return;
      }

      const usuarioConsulta = laborActual?.id_usuario || userId;
      const sectorContexto = laborActual?.id_sector ?? (laborActual?.id_sector_rendimiento ? null : idSector);
      const sectorRendimientoContexto = laborActual?.id_sector_rendimiento ?? null;
      const result = await MarcacionesService.getMarcacionesLaboresAdminWithDateFilter({
        fecha: fechaFiltrada,
        id_usuario: usuarioConsulta,
        id_labor: laborActual?.id_labor || null,
        cod_cc: laborActual?.cod_cc || null,
        id_sector: sectorContexto,
        id_sector_rendimiento: sectorRendimientoContexto,
      } as any);

      if (result.success) {
        const marcaciones: any[] = result.data?.marcaciones || [];

        // Filtrar por fecha (el backend ya filtra por usuario)
        const marcacionesDia = marcaciones.filter((m: any) => {
          const fechaBD = m.fecha_marcacion?.substring(0, 10);
          return fechaBD === fechaFiltrada;
        });

        // Mantener cada evento individual para que el operador vea todas sus marcaciones.
        // aparecer en varias labores distintas el mismo día (ej: Aseo y Plantación)
        const todos: RegistroItem[] = marcacionesDia
          .filter((m: any) => m.person_id)
          .map((m: any) => ({
            id_marcacion_labores: m.id_marcacion_labores,
            nombre: m.full_name || '',
            role: m.labor || '',
            entrada: m.entra && m.hora_entrada ? formatHora(m.hora_entrada) : null,
            salida: m.sale && m.hora_salida ? formatHora(m.hora_salida) : null,
            person_id: Number(m.person_id),
            entra: m.entra,
            sale: m.sale,
            cod_cc: m.cod_cc || '',
            laborNombre: m.labor || '',
          }));

        setRegistrosFlat(todos);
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
    // Pasar labor directamente para evitar el closure stale de React
    await cargarMarcacionesBackend(fechaSeleccionada, labor);
  };

  const cerrarModal = () => {
    setModalVisible(false);
    setLaborSeleccionada(null);
    setRegistrosFlat([]); // Limpiar al cerrar
    setBusquedaPersona('');
    setIsReadingNfc(false);
    setTipoMarcacion(null);
    setScannedPeople([]);
    stopScanningLoop(); // Detener loop si está activo
    NfcManager.cancelTechnologyRequest().catch(() => { });
  };

  const stopScanningLoop = () => {
    scanLoopRef.current = false;
    setScanningModalVisible(false);
    if (inactivityTimer) {
      clearTimeout(inactivityTimer);
      setInactivityTimer(null);
    }
    if (countdownRef.current) {
      clearInterval(countdownRef.current);
      countdownRef.current = null;
    }
    setInactivityCountdown(30);
  };

  // TERMINAR: guarda todo lo que está en el buffer al backend
  const terminarMarcacion = async () => {
    const pendientes = [...pendingScansRef.current];
    pendingScansRef.current = [];
    scanLoopRef.current = false;
    NfcManager.cancelTechnologyRequest().catch(() => { });

    if (pendientes.length === 0) {
      // Nada que guardar, solo cerrar
      stopScanningLoop();
      setIsReadingNfc(false);
      setTipoMarcacion(null);
      return;
    }

    setIsSaving(true);
    setScanningMessage(`💾 Guardando ${pendientes.length} marcación(es)...`);

    let guardados = 0;
    let errores = 0;
    for (const marcacion of pendientes) {
      try {
        const result = await MarcacionesService.addMarcacionOperador(marcacion);
        if (result.success) {
          guardados++;
        } else {
          errores++;
          console.warn('Error al guardar marcación:', result.message);
        }
      } catch (e) {
        errores++;
        console.warn('Excepción al guardar marcación:', e);
      }
    }

    // Capturar labor antes de limpiar el loop
    const laborActual = laborSeleccionada;
    await cargarMarcacionesBackend(fechaSeleccionada, laborActual);
    setIsSaving(false);
    stopScanningLoop();
    setIsReadingNfc(false);
    setTipoMarcacion(null);

    // Pequeño delay para que React re-renderice las tabs ANTES de mostrar el Alert
    setTimeout(() => {
      if (errores === 0) {
        Alert.alert('✅ Marcaciones guardadas', `${guardados} marcación(es) registrada(s) correctamente.`);
      } else {
        Alert.alert('⚠️ Guardado parcial', `${guardados} guardada(s), ${errores} con error. Revisa la lista.`);
      }
    }, 200);
  };

  // CANCELAR: descarta todo el buffer sin guardar nada
  const cancelarMarcacion = () => {
    pendingScansRef.current = [];
    stopScanningLoop();
    setIsReadingNfc(false);
    setTipoMarcacion(null);
    setScannedPeople([]);
    NfcManager.cancelTechnologyRequest().catch(() => { });
  };

  const resetInactivityTimer = () => {
    // Limpiar timers anteriores
    if (inactivityTimer) clearTimeout(inactivityTimer);
    if (countdownRef.current) clearInterval(countdownRef.current);

    setInactivityCountdown(30);

    countdownRef.current = setInterval(() => {
      setInactivityCountdown(prev => {
        if (prev <= 1) {
          clearInterval(countdownRef.current);
          countdownRef.current = null;
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    // Al vencer el timer, autoguardar (no silenciosamente descartar)
    const timer = setTimeout(() => {
      console.log('⏰ Inactividad: autoguardando marcaciones pendientes...');
      terminarMarcacion();
    }, 30000);

    setInactivityTimer(timer);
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
    const fechaISO = formatLocalDateKey(fechaTemporalSeleccionada);
    const hoy = formatLocalDateKey(new Date());
    seguimientoAutomaticoDiaRef.current = fechaISO === hoy;
    setFechaSeleccionada(fechaISO);
    setModalFechaVisible(false);
    cargarMarcacionesBackend(fechaISO, laborSeleccionada);
  };

  // Función unificada para Escaneo Continuo (Entrada/Salida)
  const iniciarEscaneoContinuo = async (tipo: 'entrada' | 'salida') => {
    try {
      const supported = await NfcManager.isSupported();
      if (!supported) {
        Alert.alert("NFC no disponible", "Este dispositivo no soporta NFC o está deshabilitado");
        return;
      }

      const enabled = await NfcManager.isEnabled();
      if (!enabled) {
        Alert.alert("NFC deshabilitado", "Por favor, habilita NFC en la configuración de tu dispositivo");
        return;
      }

      // Configuración inicial
      setIsReadingNfc(true);
      setTipoMarcacion(tipo);
      setScannedPeople([]);
      pendingScansRef.current = []; // Limpiar buffer
      setScanningMessage(`Modo ${tipo === 'entrada' ? 'Entrada' : 'Salida'}: Acerque pulsera...`);
      scanLoopRef.current = true;
      setScanningModalVisible(true);

      resetInactivityTimer(); // Iniciar timer de 30s

      console.log(`🚀 Iniciando bucle de escaneo continuo: ${tipo}`);

      // BUCLE PRINCIPAL DE ESCANEO
      while (scanLoopRef.current) {
        try {
          await NfcManager.requestTechnology(NfcTech.Ndef);
          const tag = await NfcManager.getTag();

          if (tag && tag.ndefMessage && tag.ndefMessage.length > 0) {
            // Reiniciar timer al detectar actividad
            resetInactivityTimer();

            const ndefRecord = tag.ndefMessage[0];
            const payload = ndefRecord.payload;

            if (payload && payload.length > 0) {
              const languageCodeLength = payload[0] & 0x3F;
              const textBytes = payload.slice(1 + languageCodeLength);
              const personIdStr = String.fromCharCode(...textBytes);
              const personId = Number(personIdStr);

              console.log('Person ID leído:', personId);
              const persona = personal.find((p: any) => p.person_id === personId);

              if (persona) {
                // Procesar Marcación Automáticamente
                await procesarMarcacionAutomatica(persona, tipo);
              } else {
                setScanningMessage(`❌ Persona no encontrada (ID: ${personId})`);
                setTimeout(() => setScanningMessage(`Modo ${tipo === 'entrada' ? 'Entrada' : 'Salida'}: Acerque pulsera...`), 2000);
              }
            }
          }
        } catch (ex: any) {
          // Si el usuario cancela o hay error de lectura, solo logueamos y seguimos (o paramos si es cancel real)
          // console.warn('Ciclo NFC:', ex);
          // Si el error es "cancelled" por nosotros (timeout), el loop se detendrá por la ref
        } finally {
          // Importante: Cancelar request para permitir "levantar y volver a poner" la pulsera
          // y liberar el recurso para la siguiente iteración
          await NfcManager.cancelTechnologyRequest().catch(() => { });

          // Pequeña pausa para evitar lecturas "metralleta" del mismo tag si no se mueve
          if (scanLoopRef.current) await new Promise(resolve => setTimeout(resolve, 1000));
        }
      }

      console.log('🛑 Bucle de escaneo finalizado');

    } catch (error) {
      console.warn('Error general en escaneo:', error);
      setIsReadingNfc(false);
      setTipoMarcacion(null);
      setScanningModalVisible(false);
    }
  };

  const procesarMarcacionAutomatica = async (persona: any, tipo: 'entrada' | 'salida') => {
    const ahora = new Date();
    const esEntrada = tipo === 'entrada';

    // ❌ Evitar duplicado en el mismo ciclo de escaneo
    const yaEscaneado = pendingScansRef.current.some(
      (m: any) => Number(m.person_id) === Number(persona.person_id)
    );
    if (yaEscaneado) {
      setScanningMessage(`⚠️ ${persona.full_name} ya fue registrado en esta sesión`);
      setTimeout(() => {
        if (scanLoopRef.current) setScanningMessage(`Modo ${tipo === 'entrada' ? 'Entrada' : 'Salida'}: Acerque siguiente...`);
      }, 2000);
      return;
    }

    const marcacion = {
      person_id: persona.person_id,
      id_labor: laborSeleccionada!.id_labor,
      cod_cc: laborSeleccionada!.cod_cc,
      id_usuario: laborSeleccionada!.id_usuario,
      fecha_marcacion: formatLocalDateKey(ahora),
      entra: esEntrada ? 1 : 0,
      sale: esEntrada ? 0 : 1,
      hora_entrada: esEntrada ? formatTime(ahora) : null,
      hora_salida: esEntrada ? null : formatTime(ahora),
      estado: 1,
      full_name: persona.full_name,
      labor: laborSeleccionada!.labor
    };

    // Agregar al buffer transaccional (NO llamar al backend aquí)
    pendingScansRef.current = [...pendingScansRef.current, marcacion];

    // Feedback visual instantáneo (sin esperar red)
    setScanningMessage(`✅ Registrado: ${persona.full_name}`);
    setScannedPeople(prev => [{
      nombre: persona.full_name,
      hora: formatTime(ahora),
      exito: true
    }, ...prev]);

    // Restaurar mensaje base
    setTimeout(() => {
      if (scanLoopRef.current) setScanningMessage(`Modo ${tipo === 'entrada' ? 'Entrada' : 'Salida'}: Acerque siguiente...`);
    }, 1200);
  };



  const getTodosLosEventos = (): any[] => {
    if (!laborSeleccionada) return [];
    
    let registros = registrosFlat.filter(r => {
      const laborOk =
        (r as any).laborNombre === laborSeleccionada.labor &&
        (r as any).cod_cc === laborSeleccionada.cod_cc;
      return laborOk;
    });

    if (busquedaPersona.trim()) {
      registros = registros.filter(r =>
        r.nombre.toLowerCase().includes(busquedaPersona.toLowerCase())
      );
    }

    // Ordenar para que aparezcan primero las personas con actividad reciente
    registros.sort((a, b) => {
      const horaA = a.salida || a.entrada || '';
      const horaB = b.salida || b.entrada || '';
      return horaB.localeCompare(horaA);
    });

    return registros;
  };

  const renderRegistroMixto = ({ item, index }: { item: any, index: number }) => {
    return (
      <View style={[styles.registroCard, { flexDirection: 'column', paddingVertical: 18, paddingHorizontal: 16 }]}>
        <Text style={[styles.nombreTrabajador, { fontSize: 18, marginBottom: 8 }]}>{item.nombre}</Text>
        <View style={[styles.horarioRow, { marginTop: 4, justifyContent: 'flex-start', gap: 30 }]}>
          {/* Entrada */}
          <View style={styles.horarioInfo}>
            <Text style={[styles.horarioLabel, { color: '#2e7d32', fontWeight: 'bold', fontSize: 15 }]}>Entrada:</Text>
            <Text style={[styles.horarioTexto, { color: '#2e7d32', fontSize: 18 }]}>{item.entrada || '--:--'}</Text>
          </View>
          
          {/* Salida */}
          <View style={styles.horarioInfo}>
            <Text style={[styles.horarioLabel, { color: '#c62828', fontWeight: 'bold', fontSize: 15 }]}>Salida:</Text>
            <Text style={[styles.horarioTexto, { color: '#c62828', fontSize: 18 }]}>{item.salida || '--:--'}</Text>
          </View>
        </View>
      </View>
    );
  };

  // getEntradas / getSalidas filtra sobre la lista plana (sin key lookup)
  const getEntradas = (): RegistroItem[] => {
    if (!laborSeleccionada) return [];
    let registros = registrosFlat.filter(r => {
      const laborOk =
        (r as any).laborNombre === laborSeleccionada.labor &&
        (r as any).cod_cc === laborSeleccionada.cod_cc;
      return r.entrada && laborOk;
    });
    if (busquedaPersona.trim()) {
      registros = registros.filter(r =>
        r.nombre.toLowerCase().includes(busquedaPersona.toLowerCase())
      );
    }
    return registros.sort((a, b) => (b.entrada || '').localeCompare(a.entrada || ''));
  };

  const getSalidas = (): RegistroItem[] => {
    if (!laborSeleccionada) return [];
    let registros = registrosFlat.filter(r => {
      const laborOk =
        (r as any).laborNombre === laborSeleccionada.labor &&
        (r as any).cod_cc === laborSeleccionada.cod_cc;
      return r.salida && laborOk;
    });
    if (busquedaPersona.trim()) {
      registros = registros.filter(r =>
        r.nombre.toLowerCase().includes(busquedaPersona.toLowerCase())
      );
    }
    return registros.sort((a, b) => (b.salida || '').localeCompare(a.salida || ''));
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
              onPress={() => iniciarEscaneoContinuo('entrada')}
              disabled={isReadingNfc}
            >
              <Text style={styles.botonNfcText}> Marcar Entrada</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.botonNfc,
                styles.botonSalida,
                isReadingNfc && tipoMarcacion !== 'salida' && styles.botonDisabled
              ]}
              onPress={() => iniciarEscaneoContinuo('salida')}
              disabled={isReadingNfc}
            >
              <Text style={styles.botonNfcText}> Marcar Salida</Text>
            </TouchableOpacity>
          </View>

          {/* Modal de escaneo NFC activo */}
          <Modal
            animationType="fade"
            transparent={true}
            visible={scanningModalVisible}
            onRequestClose={cancelarMarcacion}
          >
            <View style={styles.scanningOverlay}>
              <View style={styles.scanningCard}>
                <Text style={styles.scanningCardTitle}>
                  {tipoMarcacion === 'entrada' ? '📥 Marcando Entrada' : '📤 Marcando Salida'}
                </Text>

                {isSaving ? (
                  <>
                    <ActivityIndicator size="large" color="#2e7d32" style={{ marginVertical: 16 }} />
                    <Text style={[styles.scanningCardMsg, { color: '#2e7d32', fontWeight: '600' }]}>
                      {scanningMessage}
                    </Text>
                  </>
                ) : (
                  <>
                    <ActivityIndicator size="large" color="#007AFF" style={{ marginVertical: 16 }} />
                    <Text style={styles.scanningCardMsg}>{scanningMessage}</Text>
                  </>
                )}

                {/* Countdown visible solo cuando no está guardando */}
                {!isSaving && (
                  <View style={styles.countdownContainer}>
                    <Text style={styles.countdownLabel}>
                      {scannedPeople.length > 0 ? `${scannedPeople.length} marcado(s) — cierre en:` : 'Cierre automático en:'}
                    </Text>
                    <Text style={[
                      styles.countdownNumber,
                      inactivityCountdown <= 10 && { color: '#ff3b30' }
                    ]}>{inactivityCountdown}s</Text>
                  </View>
                )}

                {/* Lista de últimos escaneados */}
                {scannedPeople.length > 0 && (
                  <View style={styles.scannedListContainer}>
                    <Text style={styles.scannedListTitle}>En esta sesión ({scannedPeople.length}):</Text>
                    {scannedPeople.slice(0, 5).map((p, i) => (
                      <View key={i} style={styles.scannedItem}>
                        <Text style={[styles.scannedItemText, !p.exito && { color: '#ff3b30' }]}>
                          {p.exito ? '✓' : '✗'} {p.nombre} — {p.hora}
                        </Text>
                      </View>
                    ))}
                    {scannedPeople.length > 5 && (
                      <Text style={{ fontSize: 12, color: '#999', marginTop: 4 }}>
                        +{scannedPeople.length - 5} más...
                      </Text>
                    )}
                  </View>
                )}

                {/* Botones de acción */}
                {!isSaving && (
                  <View style={styles.scanningActionButtons}>
                    <TouchableOpacity
                      style={styles.terminarBtn}
                      onPress={terminarMarcacion}
                    >
                      <Text style={styles.terminarBtnText}>
                        ✅ Terminar{scannedPeople.length > 0 ? ` (${scannedPeople.length})` : ''}
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.cancelarMarcacionBtn}
                      onPress={cancelarMarcacion}
                    >
                      <Text style={styles.cancelarMarcacionBtnText}>❌ Cancelar</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            </View>
          </Modal>

          <View style={styles.tabContainer}>
            {/* Botones de Entradas y Salidas comentados según solicitud 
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
            */}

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
                  keyExtractor={(item, index) => `entrada-${item.id_marcacion_labores || item.person_id}-${index}`}
                  renderItem={renderRegistroEntrada}
                  ListEmptyComponent={
                    <Text style={styles.emptyTabText}>
                      No hay entradas registradas
                    </Text>
                  }
                  showsVerticalScrollIndicator={false}
                />
              ) : (
                <FlatList
                  data={getSalidas()}
                  keyExtractor={(item, index) => `salida-${item.id_marcacion_labores || item.person_id}-${index}`}
                  renderItem={renderRegistroSalida}
                  ListEmptyComponent={
                    <Text style={styles.emptyTabText}>
                      No hay salidas registradas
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
                  {formatFecha(formatLocalDateKey(fechaTemporalSeleccionada))}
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

  // Estilos Escaneo Continuo
  scanningStatusContainer: {
    backgroundColor: '#e3f2fd',
    padding: 15,
    margin: 10,
    borderRadius: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#90caf9',
  },
  scanningStatusText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1976d2',
    marginTop: 8,
    textAlign: 'center',
  },
  scanningSubtext: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
    marginBottom: 10,
  },
  stopButton: {
    backgroundColor: '#d32f2f',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
    marginTop: 5,
  },
  stopButtonText: {
    color: '#fff',
    fontWeight: 'bold',
  },
  sessionList: {
    marginTop: 15,
    width: '100%',
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 10,
    maxHeight: 200,
  },
  sessionListTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    marginBottom: 5,
    color: '#444',
  },
  sessionItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  sessionItemTime: {
    color: '#666',
    fontSize: 12,
    marginRight: 10,
  },
  sessionItemName: {
    flex: 1,
    fontSize: 14,
    color: '#333',
  },
  fabSubtext: {
    color: '#fff',
    fontSize: 10,
    marginTop: 2,
    opacity: 0.9,
  },
  disabledTab: {
    opacity: 0.5,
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

  // === Escaneo NFC Modal ===
  scanningOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  scanningCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 24,
    width: '100%',
    maxWidth: 380,
    alignItems: 'center',
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  scanningCardTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1a1a1a',
    marginBottom: 4,
    textAlign: 'center',
  },
  scanningCardMsg: {
    fontSize: 15,
    color: '#555',
    textAlign: 'center',
    marginBottom: 12,
  },
  countdownContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 16,
    backgroundColor: '#f0f4ff',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  countdownLabel: {
    fontSize: 13,
    color: '#555',
  },
  countdownNumber: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#007AFF',
  },
  scannedListContainer: {
    width: '100%',
    marginBottom: 16,
    backgroundColor: '#f9f9f9',
    borderRadius: 8,
    padding: 12,
  },
  scannedListTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#333',
    marginBottom: 6,
  },
  scannedItem: {
    paddingVertical: 3,
  },
  scannedItemText: {
    fontSize: 13,
    color: '#2e7d32',
  },
  // Botones de acción del escáner
  scanningActionButtons: {
    flexDirection: 'row',
    width: '100%',
    gap: 10,
    marginTop: 8,
  },
  terminarBtn: {
    flex: 1,
    backgroundColor: '#2e7d32',
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
  },
  terminarBtnText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: 'bold',
  },
  cancelarMarcacionBtn: {
    flex: 1,
    backgroundColor: '#f5f5f5',
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#ddd',
  },
  cancelarMarcacionBtnText: {
    color: '#333',
    fontSize: 15,
    fontWeight: '600',
  },
  // Estilos legacy (se mantienen por compatibilidad)
  cancelarEscaneoBtn: {
    backgroundColor: '#ff3b30',
    paddingVertical: 14,
    paddingHorizontal: 32,
    borderRadius: 10,
    marginTop: 4,
    width: '100%',
    alignItems: 'center',
  },
  cancelarEscaneoBtnText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
});

export default LaboresScreen;
