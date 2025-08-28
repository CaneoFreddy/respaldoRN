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
import { Picker } from '@react-native-picker/picker';
import DateTimePicker from '@react-native-community/datetimepicker';
import LaboresOperadorService from '../../hooks/laboresOperadorService';
import MarcacionesService from '../../hooks/marcacionService';
import AuthService from '../../hooks/AuthService';

const { width: screenWidth } = Dimensions.get('window');

// Tipos
interface Labor {
  id_labor: number;
  labor: string;
  cod_cc?: string;
  nombre_cc?: string;
}

interface RegistroItem {
  id_marcacion_labores?: number;
  nombre: string;
  role: string;
  entrada: string | null;
  salida: string | null;
}

const LaboresScreen = () => {
  const [labores, setLabores] = useState<Labor[]>([]);
  const [laboresFiltradas, setLaboresFiltradas] = useState<Labor[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);

  // Estados del modal de labor
  const [modalVisible, setModalVisible] = useState(false);
  const [laborSeleccionada, setLaborSeleccionada] = useState<Labor | null>(null);
  const [registrosPorLabor, setRegistrosPorLabor] = useState<{[key: string]: RegistroItem[]}>({});
  const [activeTab, setActiveTab] = useState<'entradas' | 'salidas'>('entradas');

  // Estados para el selector de fecha
  const [fechaSeleccionada, setFechaSeleccionada] = useState<string>(new Date().toISOString().split('T')[0]);
  const [fechaTemporalSeleccionada, setFechaTemporalSeleccionada] = useState<Date>(new Date());
  const [modalFechaVisible, setModalFechaVisible] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);

  // Estados para el buscador de personas
  const [busquedaPersona, setBusquedaPersona] = useState<string>('');

  // Nuevo estado para mapeo de centros de costo
  const [mapaoCentrosCosto, setMapaCentrosCosto] = useState<{[key: string]: string}>({});

  useEffect(() => {
    const init = async () => {
      const userData = await AuthService.getUserData();
      if (userData?.id_usuario) {
        // Primero cargar el mapeo de centros de costo
        await cargarMapaCentrosCosto();
        // Luego cargar las labores
        cargarLabores(userData.id_usuario);
      } else {
        Alert.alert('Error', 'No se encontró usuario autenticado');
      }
    };
    init();
  }, []);

  // Cargar marcaciones cuando cambia la fecha
  useEffect(() => {
    if (fechaSeleccionada && laborSeleccionada) {
      cargarMarcacionesBackend(fechaSeleccionada);
    }
  }, [fechaSeleccionada, laborSeleccionada]);

  // Nueva función para cargar el mapeo de centros de costo
  const cargarMapaCentrosCosto = async () => {
    try {
      const result = await MarcacionesService.getMarcacionesLaboresAdmin();
      
      if (result.success && result.data?.marcaciones) {
        const mapa: {[key: string]: string} = {};
        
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

  const cargarLabores = async (id_usuario: number) => {
    try {
      setLoading(true);

      const result = await LaboresOperadorService.getLaboresPorUsuario(id_usuario);

      if (result.success && Array.isArray(result.labores)) {
        // Enriquecer las labores con el nombre_cc del mapa
        const laboresEnriquecidas = result.labores.map((labor: Labor) => ({
          ...labor,
          nombre_cc: labor.cod_cc ? mapaoCentrosCosto[labor.cod_cc] || labor.nombre_cc : labor.nombre_cc
        }));

        setLabores(laboresEnriquecidas);
        setLaboresFiltradas(laboresEnriquecidas);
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
      const result = await MarcacionesService.getMarcacionesLaboresAdmin();
      if (result.success) {
        const marcaciones = result.data?.marcaciones || [];

        // Filtrar marcaciones por fecha y labor seleccionada
        const marcacionesFiltradas = marcaciones.filter((m: any) => {
          const fechaBD = m.fecha_marcacion?.substring(0, 10);
          const laborCoincide = laborSeleccionada && 
            (m.id_labor === laborSeleccionada.id_labor || m.labor === laborSeleccionada.labor);
          return fechaBD === fechaFiltrada && laborCoincide;
        });

        // Agrupar marcaciones por labor
        const nuevoRegistrosPorLabor: {[key: string]: RegistroItem[]} = {};
        marcacionesFiltradas.forEach((m: any) => {
          const clave = `${m.cod_cc}|${m.labor}`;
          if (!nuevoRegistrosPorLabor[clave]) nuevoRegistrosPorLabor[clave] = [];
          nuevoRegistrosPorLabor[clave].push({
            id_marcacion_labores: m.id_marcacion_labores,
            nombre: m.full_name,
            role: m.labor,
            entrada: m.entra ? formatHora(m.hora_entrada) : null,
            salida: m.sale ? formatHora(m.hora_salida) : null,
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
    // Si ya está en formato HH:mm, devolverlo directamente
    if (datetime.match(/^\d{2}:\d{2}$/)) return datetime;
    
    const fecha = new Date(datetime.includes('T') ? datetime : `1970-01-01T${datetime}`);
    const horas = String(fecha.getHours()).padStart(2, '0');
    const minutos = String(fecha.getMinutes()).padStart(2, '0');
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
    // Cargar marcaciones para la fecha actual
    await cargarMarcacionesBackend(fechaSeleccionada);
  };

  const cerrarModal = () => {
    setModalVisible(false);
    setLaborSeleccionada(null);
    setRegistrosPorLabor({});
    setBusquedaPersona(''); // Limpiar búsqueda al cerrar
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

  const getEntradas = (): RegistroItem[] => {
    if (!laborSeleccionada) return [];
    const clave = obtenerClaveLabor(laborSeleccionada);
    const registros = registrosPorLabor[clave]?.filter(r => r.entrada) || [];
    
    // Filtrar por nombre si hay búsqueda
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
    
    // Filtrar por nombre si hay búsqueda
    if (busquedaPersona.trim()) {
      return registros.filter(registro => 
        registro.nombre.toLowerCase().includes(busquedaPersona.toLowerCase())
      );
    }
    
    return registros;
  };

  const renderLaborCard = ({ item }: { item: Labor }) => {
    console.log('🎴 Renderizando card:', {
      labor: item.labor,
      cod_cc: item.cod_cc,
      nombre_cc: item.nombre_cc
    });
    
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

  //MODAL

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

      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Buscar Labores</Text>
      </View>

      {/* Buscador */}
      <View style={styles.searchContainer}>
        <TextInput
          style={styles.searchInput}
          placeholder="Buscar labores..."
          value={searchQuery}
          onChangeText={filtrarLabores}
          placeholderTextColor="#999"
        />
      </View>

      {/* Contenido principal */}
      <View style={styles.content}>
        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#007AFF" />
            <Text style={styles.loadingText}>Cargando labores...</Text>
          </View>
        ) : (
          <>
            {/* Contador de resultados */}
            <View style={styles.resultsInfo}>
              <Text style={styles.resultsText}>
                {searchQuery
                  ? `${laboresFiltradas.length} resultado${laboresFiltradas.length !== 1 ? 's' : ''}`
                  : `${labores.length} labor${labores.length !== 1 ? 'es' : ''} disponible${labores.length !== 1 ? 's' : ''}`}
              </Text>
            </View>

            {/* Lista de labores */}
            <FlatList
              data={laboresFiltradas}
              renderItem={renderLaborCard}
              keyExtractor={(item: Labor) => item.id_labor?.toString() || Math.random().toString()}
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

      {/* Modal de marcaciones (Solo visualización) */}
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

          {/* Selector de fecha (Solo visualización) */}
          <TouchableOpacity
            style={styles.fechaSelector}
            onPress={abrirModalFecha}
          >
            <Text style={styles.fechaLabel}>
              Fecha: {formatFecha(fechaSeleccionada)}
            </Text>
          </TouchableOpacity>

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

          <View style={styles.tabContainer}>
            {/* Tabs */}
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
                  keyExtractor={(item, index) => `entrada-${index}`}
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
                  keyExtractor={(item, index) => `salida-${index}`}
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
    marginBottom: 15,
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