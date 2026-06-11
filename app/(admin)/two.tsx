import React, { useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  TouchableOpacity,
  Dimensions,
  Platform,
  TextInput,
} from "react-native";
import { Picker } from "@react-native-picker/picker";
import DateTimePicker from "@react-native-community/datetimepicker";
import LaboresService from "../../hooks/laboresService";
import MarcacionesService from "../../hooks/marcacionService";
import { useUsuarios } from "../../hooks/useUsuarios";
import AuthService from "../../hooks/AuthService";
import { useAuth } from "../../hooks/useAuth";

const { width: screenWidth } = Dimensions.get("window");

type LaborItem = {
  id_labor_cc: number;
  id_labor: number;
  labor: string;
  cod_cc?: string;
  nombre_cc?: string;
  createdAt?: string;
  updatedAt?: string;
};

type UsuarioConLabores = {
  id_usuario: number;
  username: string;
  id_sector: number;
  id_mgs: number;
  nombre_sector: string;
  labores: LaborItem[];
};

type RegistroItem = {
  id_marcacion_labores?: number;
  nombre: string;
  role: string;
  entrada: string | null;
  salida: string | null;
  showPickerEntrada: boolean;
  showPickerSalida: boolean;
  nuevaEntradaISO?: string | null;
  nuevaSalidaISO?: string | null;
  horaTemporal?: Date;
};

export default function PersonasScreen() {
  const [allUsuarios, setAllUsuarios] = useState<UsuarioConLabores[]>([]);
  const [selectedUsuario, setSelectedUsuario] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  // Estado para el id_usuario del usuario autenticado (para logs)
  const [idUsuarioAutenticado, setIdUsuarioAutenticado] = useState<number | null>(null);
  const { user } = useAuth();
  const isSupervisor = (user as any)?.rol === 'SUPERVISOR_ROLE';

  // Estados del modal de labor
  const [modalVisible, setModalVisible] = useState(false);
  const [laborSeleccionada, setLaborSeleccionada] = useState<LaborItem | null>(
    null
  );
  const [registrosPorLabor, setRegistrosPorLabor] = useState<{
    [key: string]: RegistroItem[];
  }>({});
  const [activeTab, setActiveTab] = useState<"entradas" | "salidas">(
    "entradas"
  );

  // Estados para el selector de fecha
  const [fechaSeleccionada, setFechaSeleccionada] = useState<string>(
    new Date().toISOString().split("T")[0]
  );
  const [fechaTemporalSeleccionada, setFechaTemporalSeleccionada] =
    useState<Date>(new Date());
  const [modalFechaVisible, setModalFechaVisible] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);

  // Estados del FAB
  const [modalFabVisible, setModalFabVisible] = useState(false);
  const [formData, setFormData] = useState({
    person_id: "",
    personName: "",
    entra: true, // true = entrada, false = salida
    hora: new Date(),
  });
  const [showTimePickerForm, setShowTimePickerForm] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [showUserSearch, setShowUserSearch] = useState(false);

  // Edición/acciones
  const [editandoRegistro, setEditandoRegistro] = useState<{
    [key: string]: boolean;
  }>({});
  const [processing, setProcessing] = useState<boolean>(false);
  const [showTimePicker, setShowTimePicker] = useState<{
    visible: boolean;
    tipo: "entrada" | "salida" | null;
    index: number | null;
  }>({
    visible: false,
    tipo: null,
    index: null,
  });

  // Hook de usuarios
  const {
    results: usuarioResults,
    isLoading: loadingUsuarios,
    handleInput,
  } = useUsuarios();

  // NUEVO: Estado para el buscador de personas en el modal principal
  const [busquedaPersona, setBusquedaPersona] = useState<string>("");

  // Cargar id_usuario del usuario autenticado al inicio
  useEffect(() => {
    const cargarUsuarioAutenticado = async () => {
      try {
        const userData = await AuthService.getUserData();
        if (userData?.id_usuario) {
          setIdUsuarioAutenticado(userData.id_usuario);
        }
      } catch (error) {
        console.error('Error al cargar usuario autenticado:', error);
      }
    };
    cargarUsuarioAutenticado();
  }, []);

  // Cargar labores desde API
  useEffect(() => {
    cargarLabores();
  }, []);

  // Cargar marcaciones cuando cambia la fecha o el usuario seleccionado
  useEffect(() => {
    if (fechaSeleccionada && selectedUsuario) {
      cargarMarcacionesBackend(fechaSeleccionada);
    } else {
      // Si no hay usuario seleccionado, limpiar las marcaciones
      setRegistrosPorLabor({});
    }
  }, [fechaSeleccionada, selectedUsuario]);

  const cargarLabores = async () => {
    try {
      setLoading(true);
      const result = await LaboresService.getTodasLasLabores();
      if (!result.success)
        throw new Error(result.message || "Error al cargar usuarios con labores");
      const data = Array.isArray(result.usuarios) ? result.usuarios : [];
      setAllUsuarios(data);
    } catch (e: any) {
      console.error(e);
      Alert.alert("Error", e?.message || "No se pudieron cargar los usuarios con labores");
    } finally {
      setLoading(false);
    }
  };

  const cargarMarcacionesBackend = async (fechaFiltrada: string) => {
    try {
      // Validar que haya un usuario seleccionado
      if (!selectedUsuario) {
        setRegistrosPorLabor({});
        return;
      }

      // Usar la nueva función con filtro de fecha y usuario del backend
      const result =
        await MarcacionesService.getMarcacionesLaboresAdminWithDateFilter(
          fechaFiltrada as any,
          selectedUsuario as any
        );

      if (result.success) {
        const marcaciones = result.data?.marcaciones || [];

        // Filtrar por id_usuario si el backend no lo hace automáticamente
        // (filtro adicional en frontend por si acaso)
        const marcacionesFiltradas = marcaciones.filter((m: any) => {
          // Si la marcación tiene id_usuario, filtrar por él
          if (m.id_usuario !== undefined) {
            return m.id_usuario === selectedUsuario;
          }
          // Si no tiene id_usuario en los datos, incluir todas (el backend debería filtrar)
          return true;
        });

        // Agrupar marcaciones por labor
        const nuevoRegistrosPorLabor: { [key: string]: RegistroItem[] } = {};
        marcacionesFiltradas.forEach((m: any) => {
          const clave = `${m.cod_cc}|${m.labor}`;
          if (!nuevoRegistrosPorLabor[clave])
            nuevoRegistrosPorLabor[clave] = [];
          nuevoRegistrosPorLabor[clave].push({
            id_marcacion_labores: m.id_marcacion_labores,
            nombre: m.full_name,
            role: m.labor,
            entrada: m.entra ? formatHora(m.hora_entrada) : null,
            salida: m.sale ? formatHora(m.hora_salida) : null,
            showPickerEntrada: false,
            showPickerSalida: false,
            nuevaEntradaISO: null,
            nuevaSalidaISO: null,
            horaTemporal: undefined,
          });
        });
        setRegistrosPorLabor(nuevoRegistrosPorLabor);
      }
    } catch (error) {
      console.error("Error al cargar marcaciones:", error);
      Alert.alert("Error", "No se pudieron cargar las marcaciones");
    }
  };

  // Obtener labores del usuario seleccionado
  const laboresFiltradas = useMemo(() => {
    if (!selectedUsuario) return [];
    const usuarioSeleccionado = allUsuarios.find((u) => u.id_usuario === selectedUsuario);
    return usuarioSeleccionado?.labores || [];
  }, [allUsuarios, selectedUsuario]);

  const obtenerClaveLabor = (labor: LaborItem): string =>
    `${labor.cod_cc}|${labor.labor}`;

  const formatHora = (datetime: string | null): string => {
    if (!datetime) return "";
    // Si ya está en formato HH:mm, devolverlo directamente
    if (datetime.match(/^\d{2}:\d{2}$/)) return datetime;

    const fecha = new Date(
      datetime.includes("T") ? datetime : `1970-01-01T${datetime}`
    );
    const horas = String(fecha.getHours()).padStart(2, "0");
    const minutos = String(fecha.getMinutes()).padStart(2, "0");
    return `${horas}:${minutos}`;
  };

  const formatFecha = (fechaIso: string): string => {
    const [anio, mes, dia] = fechaIso.split("-");
    return `${dia}/${mes}/${anio}`;
  };

  const abrirModal = async (labor: LaborItem) => {
    setLaborSeleccionada(labor);
    setModalVisible(true);
    // Limpiar búsqueda al abrir modal
    setBusquedaPersona("");
  };

  const cerrarModal = () => {
    Alert.alert(
      "¿Cerrar Labor?",
      `¿Deseas cerrar esta labor: ${laborSeleccionada?.labor}?`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Cerrar",
          onPress: () => {
            setModalVisible(false);
            setLaborSeleccionada(null);
          },
        },
      ]
    );
  };

  // Funciones del FAB
  const abrirModalFab = () => {
    if (!selectedUsuario) {
      Alert.alert("Error", "Selecciona primero un sector");
      return;
    }
    if (!laborSeleccionada) {
      Alert.alert("Error", "Selecciona primero una labor");
      return;
    }
    // Resetear formulario
    setFormData({
      person_id: "",
      personName: "",
      entra: true,
      hora: new Date(),
    });
    setSearchText("");
    setShowUserSearch(false);
    setModalFabVisible(true);
  };

  const seleccionarUsuario = (usuario: any) => {
    setFormData((prev) => ({
      ...prev,
      person_id: usuario.person_id?.toString() || "",
      personName: usuario.full_name || "",
    }));
    setSearchText(usuario.full_name || "");
    setShowUserSearch(false);
  };

  const manejarBusquedaUsuario = (text: string) => {
    setSearchText(text);
    setShowUserSearch(text.length > 0);
    handleInput(text);
  };

  const onHoraFormChange = (event: any, selectedDate: Date | undefined) => {
    setShowTimePickerForm(false);
    if (selectedDate) {
      setFormData((prev) => ({ ...prev, hora: selectedDate }));
    }
  };

  const guardarNuevaMarcacion = async () => {
    if (!formData.person_id) {
      Alert.alert("Error", "Selecciona una persona antes de continuar.");
      return;
    }

    if (!laborSeleccionada) {
      Alert.alert("Error", "Debes seleccionar primero una labor.");
      return;
    }

    // Evitar crear salida si no hay entrada
    if (!formData.entra) {
      const clave = obtenerClaveLabor(laborSeleccionada);
      const registros = registrosPorLabor[clave] || [];
      const usuarioTieneEntrada = registros.some(
        (r) => r.nombre === formData.personName && r.entrada
      );
      if (!usuarioTieneEntrada) {
        Alert.alert(
          "Error",
          "No se puede crear una salida porque es necesario que exista una entrada previa para este usuario."
        );
        return;
      }
    }

    if (!selectedUsuario) {
      Alert.alert("Error", "Debes seleccionar un sector antes de crear una marcación.");
      return;
    }

    try {
      setProcessing(true);
      const horas = String(formData.hora.getHours()).padStart(2, "0");
      const minutos = String(formData.hora.getMinutes()).padStart(2, "0");
      const horaFormateada = `${horas}:${minutos}`;

      const payload = {
        person_id: parseInt(formData.person_id),
        id_labor: laborSeleccionada.id_labor,
        cod_cc: laborSeleccionada.cod_cc || "",
        id_usuario: selectedUsuario, // Sector seleccionado (lógica de negocio)
        id_usuario_autenticado: idUsuarioAutenticado, // Usuario logueado (para logs)
        fecha_marcacion: fechaSeleccionada,
        entra: formData.entra ? 1 : 0,
        sale: formData.entra ? 0 : 1,
        hora_entrada: formData.entra ? horaFormateada : null,
        hora_salida: formData.entra ? null : horaFormateada,
        estado: 1,
      };

      const result = await MarcacionesService.addMarcacionAdmin(payload);
      if (!result.success)
        throw new Error(
          result.message || "Error desconocido al crear la marcación"
        );

      // Verificar si hubo cierre automático de labor anterior
      if (result.data?.auto_closed) {
        const closed = result.data.auto_closed;
        Alert.alert(
          "⚠️ Labor Anterior Cerrada Automáticamente",
          `Se cerró automáticamente la entrada de ${formData.personName} en:\n\n` +
          `📋 Labor: ${closed.labor}\n` +
          `🏢 Centro de Costo: ${closed.nombre_cc}\n` +
          `📅 Fecha: ${formatFecha(closed.fecha_marcacion)}\n` +
          `🕐 Entrada: ${closed.hora_entrada}\n` +
          `🕑 Salida: ${closed.hora_salida}\n` +
          `⏱️ Tiempo trabajado: ${closed.tiempo}\n\n` +
          `✅ Se creó la nueva marcación correctamente.`,
          [{ text: "Entendido" }]
        );
      } else {
        Alert.alert("Éxito", "Marcación creada correctamente");
      }

      setModalFabVisible(false);
      await cargarMarcacionesBackend(fechaSeleccionada);
    } catch (error: any) {
      console.error("Error al guardar marcación:", error);
      Alert.alert(
        "Error",
        error?.message || "No se pudo crear la marcación. Revise los datos."
      );
    } finally {
      setProcessing(false);
    }
  };

  const renderUsuarioItem = ({ item }: { item: any }) => (
    <TouchableOpacity
      style={styles.usuarioItem}
      onPress={() => seleccionarUsuario(item)}
      activeOpacity={0.7}
    >
      <View style={styles.usuarioInfo}>
        <Text style={styles.usuarioNombre}>{item.full_name}</Text>
        <Text style={styles.usuarioRut}>RUT: {item.rut}</Text>
        {item.person_id && (
          <Text style={styles.usuarioId}>ID: {item.person_id}</Text>
        )}
      </View>
    </TouchableOpacity>
  );

  // Fecha
  const abrirModalFecha = () => {
    setFechaTemporalSeleccionada(new Date(fechaSeleccionada + "T00:00:00"));
    setModalFechaVisible(true);
  };

  const onFechaTemporalChange = (event: any, selectedDate?: Date) => {
    setShowDatePicker(false);
    if (selectedDate) setFechaTemporalSeleccionada(selectedDate);
  };

  const confirmarFecha = () => {
    const fechaISO = fechaTemporalSeleccionada.toISOString().split("T")[0];
    setFechaSeleccionada(fechaISO);
    setModalFechaVisible(false);
    cargarMarcacionesBackend(fechaISO);
  };

  const getEntradas = (): RegistroItem[] => {
    if (!laborSeleccionada) return [];
    const clave = obtenerClaveLabor(laborSeleccionada);
    const registros = registrosPorLabor[clave]?.filter((r) => r.entrada) || [];

    // NUEVO: Filtrar por nombre si hay búsqueda
    if (busquedaPersona.trim()) {
      return registros.filter((registro) =>
        registro.nombre.toLowerCase().includes(busquedaPersona.toLowerCase())
      );
    }

    return registros;
  };

  const getSalidas = (): RegistroItem[] => {
    if (!laborSeleccionada) return [];
    const clave = obtenerClaveLabor(laborSeleccionada);
    const registros = registrosPorLabor[clave]?.filter((r) => r.salida) || [];

    // NUEVO: Filtrar por nombre si hay búsqueda
    if (busquedaPersona.trim()) {
      return registros.filter((registro) =>
        registro.nombre.toLowerCase().includes(busquedaPersona.toLowerCase())
      );
    }

    return registros;
  };

  const iniciarEdicion = (
    registro: RegistroItem,
    tipo: "entrada" | "salida",
    index: number
  ) => {
    const clave = obtenerClaveLabor(laborSeleccionada!);
    const registrosActuales = [...(registrosPorLabor[clave] || [])];

    // Convertir la hora actual a objeto Date para el picker
    const horaActual = tipo === "entrada" ? registro.entrada : registro.salida;
    let fechaHora = new Date();

    if (horaActual) {
      const [horas, minutos] = horaActual.split(":");
      fechaHora.setHours(parseInt(horas), parseInt(minutos));
    }

    // Actualizar el registro con la hora temporal
    const registroActualizado = {
      ...registrosActuales[index],
      horaTemporal: fechaHora,
    };

    // Mostrar el timepicker
    setShowTimePicker({
      visible: true,
      tipo,
      index,
    });

    registrosActuales[index] = registroActualizado;
    setRegistrosPorLabor((prev) => ({ ...prev, [clave]: registrosActuales }));

    const key = `${tipo}-${index}`;
    setEditandoRegistro((prev) => ({ ...prev, [key]: true }));
  };

  const onHoraChange = (event: any, selectedDate: Date | undefined) => {
    if (
      event.type === "set" &&
      selectedDate &&
      showTimePicker.index !== null &&
      showTimePicker.tipo
    ) {
      const clave = obtenerClaveLabor(laborSeleccionada!);
      const registrosActuales = [...(registrosPorLabor[clave] || [])];

      const registroActualizado = {
        ...registrosActuales[showTimePicker.index],
        horaTemporal: selectedDate,
      };

      registrosActuales[showTimePicker.index] = registroActualizado;
      setRegistrosPorLabor((prev) => ({ ...prev, [clave]: registrosActuales }));
    }

    // Cerrar el picker después de seleccionar
    setShowTimePicker({ visible: false, tipo: null, index: null });
  };

  const cancelarEdicion = (
    registro: RegistroItem,
    tipo: "entrada" | "salida",
    index: number
  ) => {
    const clave = obtenerClaveLabor(laborSeleccionada!);
    const registrosActuales = [...(registrosPorLabor[clave] || [])];

    const registroActualizado = {
      ...registrosActuales[index],
      horaTemporal: undefined,
    };

    registrosActuales[index] = registroActualizado;
    setRegistrosPorLabor((prev) => ({ ...prev, [clave]: registrosActuales }));

    const key = `${tipo}-${index}`;
    setEditandoRegistro((prev) => ({ ...prev, [key]: false }));
    setShowTimePicker({ visible: false, tipo: null, index: null });
  };

  const guardarHoraRegistro = async (
    registro: RegistroItem,
    tipo: "entrada" | "salida",
    index: number
  ) => {
    const clave = obtenerClaveLabor(laborSeleccionada!);
    const registrosActuales = [...(registrosPorLabor[clave] || [])];
    const horaEditada = registrosActuales[index].horaTemporal;

    if (!horaEditada || !registro.id_marcacion_labores) return;

    try {
      setProcessing(true);

      const horas = String(horaEditada.getHours()).padStart(2, "0");
      const minutos = String(horaEditada.getMinutes()).padStart(2, "0");
      const horaFormateada = `${horas}:${minutos}`;

      // FORMATO CORRECTO según el código Angular
      const payload = {
        id_marcacion_labores: registro.id_marcacion_labores,
        entra: tipo === "entrada" ? 1 : 0,
        sale: tipo === "salida" ? 1 : 0,
        hora_entrada: tipo === "entrada" ? horaFormateada : null,
        hora_salida: tipo === "salida" ? horaFormateada : null,
        id_usuario_autenticado: idUsuarioAutenticado, // Usuario logueado (para logs)
      };

      console.log("Payload enviado:", payload);

      const resp = await MarcacionesService.updHorarioMarcacion(payload);
      if (!resp.success)
        throw new Error(resp.message || "No se pudo actualizar el horario");

      // Actualizar localmente
      const registroActualizado = {
        ...registrosActuales[index],
        horaTemporal: undefined,
      };

      if (tipo === "entrada") {
        registroActualizado.entrada = horaFormateada;
      } else {
        registroActualizado.salida = horaFormateada;
      }

      registrosActuales[index] = registroActualizado;
      setRegistrosPorLabor((prev) => ({ ...prev, [clave]: registrosActuales }));

      // Cerrar edición
      const key = `${tipo}-${index}`;
      setEditandoRegistro((prev) => ({ ...prev, [key]: false }));

      Alert.alert("Éxito", "Horario actualizado correctamente");
      await cargarMarcacionesBackend(fechaSeleccionada);
    } catch (error: any) {
      console.error("Error al guardar:", error);
      Alert.alert(
        "Error",
        error?.message ||
        "No se pudo actualizar el horario. Verifique el formato de los datos."
      );
    } finally {
      setProcessing(false);
    }
  };

  const eliminarRegistro = (registro: RegistroItem, index: number) => {
    Alert.alert(
      "Eliminar registro",
      `¿Estás seguro de eliminar este registro de ${registro.nombre}?`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Eliminar",
          style: "destructive",
          onPress: async () => {
            if (!registro.id_marcacion_labores) {
              Alert.alert("Error", "Este registro no tiene ID en BD");
              return;
            }
            try {
              setProcessing(true);
              const resp = await MarcacionesService.deleteMarcacionLabor(
                registro.id_marcacion_labores,
                0,
                idUsuarioAutenticado // Usuario logueado (para logs)
              );
              if (!resp.success)
                throw new Error(
                  resp.message || "No se pudo eliminar el registro"
                );

              // Eliminar localmente
              const clave = obtenerClaveLabor(laborSeleccionada!);
              const registrosActuales = [...(registrosPorLabor[clave] || [])];
              registrosActuales.splice(index, 1);
              setRegistrosPorLabor((prev) => ({
                ...prev,
                [clave]: registrosActuales,
              }));

              Alert.alert("Éxito", "Registro eliminado correctamente");
              await cargarMarcacionesBackend(fechaSeleccionada);
            } catch (error: any) {
              console.error(error);
              Alert.alert(
                "Error",
                error?.message || "No se pudo eliminar el registro"
              );
            } finally {
              setProcessing(false);
            }
          },
        },
      ]
    );
  };

  const renderLaborCard = ({ item }: { item: LaborItem }) => (
    <TouchableOpacity
      style={styles.card}
      onPress={() => abrirModal(item)}
      activeOpacity={0.7}
    >
      <Text style={styles.title}>{item.labor}</Text>
      {/* <Text style={styles.subtitle}>ID Labor: {item.id_labor}</Text> */}
      {/* <Text style={styles.subtitle}>ID Labor CC: {item.id_labor_cc}</Text> */}
      {item.nombre_cc && (
        <Text style={styles.centerInfo}>
          <Text style={styles.bold}>Centro costo:</Text> {item.nombre_cc}
          {item.cod_cc ? ` (${item.cod_cc})` : ""}
        </Text>
      )}
    </TouchableOpacity>
  );

  const renderRegistroEntrada = ({
    item,
    index,
  }: {
    item: RegistroItem;
    index: number;
  }) => {
    const key = `entrada-${index}`;
    const isEditing = editandoRegistro[key];
    const horaMostrar = item.horaTemporal
      ? `${String(item.horaTemporal.getHours()).padStart(2, "0")}:${String(
        item.horaTemporal.getMinutes()
      ).padStart(2, "0")}`
      : item.entrada;

    return (
      <View style={styles.registroCard}>
        <Text style={styles.nombreTrabajador}>{item.nombre}</Text>
        <View style={styles.horarioRow}>
          <View style={styles.horarioInfo}>
            <Text style={styles.horarioLabel}>Entrada:</Text>
            {isEditing ? (
              <View style={styles.timePickerContainer}>
                <TouchableOpacity
                  style={styles.horaButton}
                  onPress={() => iniciarEdicion(item, "entrada", index)}
                >
                  <Text style={styles.horarioTexto}>
                    {horaMostrar || "Seleccionar hora"}
                  </Text>
                </TouchableOpacity>
              </View>
            ) : (
              <Text style={styles.horarioTexto}>{item.entrada}</Text>
            )}
          </View>
          <View style={styles.botonesContainer}>
            {isEditing ? (
              <>
                <TouchableOpacity
                  style={[
                    styles.botonGuardar,
                    processing && styles.botonDisabled,
                  ]}
                  onPress={() =>
                    !processing && guardarHoraRegistro(item, "entrada", index)
                  }
                  disabled={processing}
                >
                  <Text style={styles.textoBotonGuardar}>
                    {processing ? "..." : "Guardar"}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.botonCancelar}
                  onPress={() => cancelarEdicion(item, "entrada", index)}
                >
                  <Text style={styles.textoBotonCancelar}>Cancelar</Text>
                </TouchableOpacity>
              </>
            ) : (
              <>
                {!isSupervisor && (
                  <>
                    <TouchableOpacity
                      style={[
                        styles.botonModificar,
                        processing && styles.botonDisabled,
                      ]}
                      onPress={() =>
                        !processing && iniciarEdicion(item, "entrada", index)
                      }
                      disabled={processing}
                    >
                      <Text style={styles.textoBotonModificar}>Modificar</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[
                        styles.botonEliminar,
                        processing && styles.botonDisabled,
                      ]}
                      onPress={() => !processing && eliminarRegistro(item, index)}
                      disabled={processing}
                    >
                      <Text style={styles.textoBotonEliminar}>Eliminar</Text>
                    </TouchableOpacity>
                  </>
                )}
              </>
            )}
          </View>
        </View>
      </View>
    );
  };

  const renderRegistroSalida = ({
    item,
    index,
  }: {
    item: RegistroItem;
    index: number;
  }) => {
    const key = `salida-${index}`;
    const isEditing = editandoRegistro[key];
    const horaMostrar = item.horaTemporal
      ? `${String(item.horaTemporal.getHours()).padStart(2, "0")}:${String(
        item.horaTemporal.getMinutes()
      ).padStart(2, "0")}`
      : item.salida;

    return (
      <View style={styles.registroCard}>
        <Text style={styles.nombreTrabajador}>{item.nombre}</Text>
        <View style={styles.horarioRow}>
          <View style={styles.horarioInfo}>
            <Text style={styles.horarioLabel}>Salida:</Text>
            {isEditing ? (
              <View style={styles.timePickerContainer}>
                <TouchableOpacity
                  style={styles.horaButton}
                  onPress={() => iniciarEdicion(item, "salida", index)}
                >
                  <Text style={styles.horarioTexto}>
                    {horaMostrar || "Seleccionar hora"}
                  </Text>
                </TouchableOpacity>
              </View>
            ) : (
              <Text style={styles.horarioTexto}>{item.salida}</Text>
            )}
          </View>
          <View style={styles.botonesContainer}>
            {isEditing ? (
              <>
                <TouchableOpacity
                  style={[
                    styles.botonGuardar,
                    processing && styles.botonDisabled,
                  ]}
                  onPress={() =>
                    !processing && guardarHoraRegistro(item, "salida", index)
                  }
                  disabled={processing}
                >
                  <Text style={styles.textoBotonGuardar}>
                    {processing ? "..." : "Guardar"}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.botonCancelar}
                  onPress={() => cancelarEdicion(item, "salida", index)}
                >
                  <Text style={styles.textoBotonCancelar}>Cancelar</Text>
                </TouchableOpacity>
              </>
            ) : (
              <>
                {!isSupervisor && (
                  <>
                    <TouchableOpacity
                      style={[
                        styles.botonModificar,
                        processing && styles.botonDisabled,
                      ]}
                      onPress={() =>
                        !processing && iniciarEdicion(item, "salida", index)
                      }
                      disabled={processing}
                    >
                      <Text style={styles.textoBotonModificar}>Modificar</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[
                        styles.botonEliminar,
                        processing && styles.botonDisabled,
                      ]}
                      onPress={() => !processing && eliminarRegistro(item, index)}
                      disabled={processing}
                    >
                      <Text style={styles.textoBotonEliminar}>Eliminar</Text>
                    </TouchableOpacity>
                  </>
                )}
              </>
            )}
          </View>
        </View>
      </View>
    );
  };

  // Render del Modal FAB
  const renderModalFab = () => (
    <Modal
      visible={modalFabVisible}
      animationType="slide"
      transparent={true}
      onRequestClose={() => setModalFabVisible(false)}
    >
      <View style={styles.modalFabOverlay}>
        <View style={styles.modalFabContent}>
          <View style={styles.modalFabHeader}>
            <Text style={styles.modalFabTitle}>
              Nueva Marcación - {laborSeleccionada?.labor}
            </Text>
            <TouchableOpacity
              style={styles.closeFabHeaderButton}
              onPress={() => setModalFabVisible(false)}
            >
              <Text style={styles.closeFabHeaderText}>✕</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.formContainer}>
            {/* Selector de persona */}
            <View style={styles.formField}>
              <Text style={styles.formLabel}>Seleccionar Persona:</Text>
              <TextInput
                style={styles.userSearchInput}
                placeholder="Buscar por nombre..."
                value={searchText}
                onChangeText={manejarBusquedaUsuario}
                autoCapitalize="words"
              />

              {/* Lista de usuarios filtrados */}
              {showUserSearch && (
                <View style={styles.userSearchResults}>
                  {loadingUsuarios ? (
                    <View style={styles.loadingUserContainer}>
                      <ActivityIndicator size="small" color="#1b5e20" />
                      <Text style={styles.loadingUserText}>Buscando...</Text>
                    </View>
                  ) : usuarioResults.length > 0 ? (
                    <FlatList
                      data={usuarioResults.slice(0, 5)} // Limitar a 5 resultados
                      keyExtractor={(item) =>
                        item.person_id?.toString() || item.rut
                      }
                      renderItem={renderUsuarioItem}
                      style={styles.userSearchList}
                      showsVerticalScrollIndicator={false}
                    />
                  ) : (
                    <Text style={styles.noUsersText}>
                      No se encontraron usuarios
                    </Text>
                  )}
                </View>
              )}

              {formData.personName ? (
                <View style={styles.selectedUserContainer}>
                  <Text style={styles.selectedUserLabel}>
                    Usuario seleccionado:
                  </Text>
                  <Text style={styles.selectedUserName}>
                    {formData.personName}
                  </Text>
                  <Text style={styles.selectedUserId}>
                    ID: {formData.person_id}
                  </Text>
                </View>
              ) : null}
            </View>

            {/* Selector de tipo (Entrada/Salida) */}
            <View style={styles.formField}>
              <Text style={styles.formLabel}>Tipo de Marcación:</Text>
              <View style={styles.tipoContainer}>
                <TouchableOpacity
                  style={[
                    styles.tipoButton,
                    formData.entra && styles.tipoButtonActive,
                  ]}
                  onPress={() =>
                    setFormData((prev) => ({ ...prev, entra: true }))
                  }
                >
                  <Text
                    style={[
                      styles.tipoButtonText,
                      formData.entra && styles.tipoButtonTextActive,
                    ]}
                  >
                    Entrada
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.tipoButton,
                    !formData.entra && styles.tipoButtonActiveSalida,
                  ]}
                  onPress={() =>
                    setFormData((prev) => ({ ...prev, entra: false }))
                  }
                >
                  <Text
                    style={[
                      styles.tipoButtonText,
                      !formData.entra && styles.tipoButtonTextActive,
                    ]}
                  >
                    Salida
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Selector de hora */}
            <View style={styles.formField}>
              <Text style={styles.formLabel}>
                Hora de {formData.entra ? "Entrada" : "Salida"}:
              </Text>
              <TouchableOpacity
                style={styles.horaFormButton}
                onPress={() => setShowTimePickerForm(true)}
              >
                <Text style={styles.horaFormText}>
                  {`${String(formData.hora.getHours()).padStart(
                    2,
                    "0"
                  )}:${String(formData.hora.getMinutes()).padStart(2, "0")}`}
                </Text>
              </TouchableOpacity>
            </View>

            {/* Información adicional */}
            <View style={styles.infoContainer}>
              <Text style={styles.infoText}>
                <Text style={styles.infoLabel}>Fecha: </Text>
                {formatFecha(fechaSeleccionada)}
              </Text>
              <Text style={styles.infoText}>
                <Text style={styles.infoLabel}>Centro de Costo: </Text>
                {laborSeleccionada?.nombre_cc}
              </Text>
            </View>

            {/* Botones de acción */}
            <View style={styles.formActions}>
              <TouchableOpacity
                style={styles.cancelarButton}
                onPress={() => setModalFabVisible(false)}
              >
                <Text style={styles.cancelarButtonText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.guardarButton,
                  (!formData.person_id || processing) &&
                  styles.guardarButtonDisabled,
                ]}
                onPress={guardarNuevaMarcacion}
                disabled={!formData.person_id || processing}
              >
                <Text style={styles.guardarButtonText}>
                  {processing ? "Guardando..." : "Guardar"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </View>

      {/* TimePicker para el formulario */}
      {showTimePickerForm && (
        <DateTimePicker
          value={formData.hora}
          mode="time"
          display={Platform.OS === "ios" ? "spinner" : "default"}
          onChange={onHoraFormChange}
        />
      )}
    </Modal>
  );

  return (
    <View style={styles.container}>
      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#1b5e20" />
        </View>
      ) : (
        <>
          {/* Selector de sectores */}
          <View style={styles.pickerContainer}>
            <Picker
              selectedValue={selectedUsuario ? selectedUsuario.toString() : ""}
              onValueChange={(value) => setSelectedUsuario(value ? parseInt(value) : null)}
              style={styles.picker}
            >
              <Picker.Item label="Seleccione sectores" value="" />
              {allUsuarios.map((usuario) => (
                <Picker.Item
                  key={usuario.id_usuario}
                  label={usuario.username}
                  value={usuario.id_usuario.toString()}
                />
              ))}
            </Picker>
          </View>

          {/* Lista de labores */}
          {selectedUsuario !== null && (
            <FlatList
              data={laboresFiltradas}
              keyExtractor={(item) => String(item.id_labor_cc)}
              renderItem={renderLaborCard}
              ListEmptyComponent={
                <Text style={styles.emptyText}>
                  No hay labores para este usuario.
                </Text>
              }
              showsVerticalScrollIndicator={false}
            />
          )}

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
                <TouchableOpacity
                  onPress={cerrarModal}
                  style={styles.closeButton}
                >
                  <Text style={styles.closeButtonText}>✕</Text>
                </TouchableOpacity>
              </View>

              {/* Selector de fecha */}
              <TouchableOpacity
                style={styles.fechaSelector}
                onPress={abrirModalFecha}
              >
                <Text style={styles.fechaLabel}>
                  Fecha: {formatFecha(fechaSeleccionada)}
                </Text>
              </TouchableOpacity>

              {/* NUEVO: Buscador de personas */}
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
                    onPress={() => setBusquedaPersona("")}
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
                      activeTab === "entradas" && styles.tabHeaderActive,
                    ]}
                    onPress={() => setActiveTab("entradas")}
                  >
                    <Text
                      style={[
                        styles.tabHeaderText,
                        activeTab === "entradas" && styles.tabHeaderTextActive,
                      ]}
                    >
                      Entradas ({getEntradas().length})
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.tabHeader,
                      activeTab === "salidas" && styles.tabHeaderSalida,
                    ]}
                    onPress={() => setActiveTab("salidas")}
                  >
                    <Text
                      style={[
                        styles.tabHeaderText,
                        activeTab === "salidas" && styles.tabHeaderTextActive,
                      ]}
                    >
                      Salidas ({getSalidas().length})
                    </Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.tabContent}>
                  {activeTab === "entradas" ? (
                    <FlatList
                      data={getEntradas()}
                      keyExtractor={(item, index) => `entrada-${index}`}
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
                      keyExtractor={(item, index) => `salida-${index}`}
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

              {/* FAB flotante */}
              {!isSupervisor && (
                <TouchableOpacity
                  style={styles.fab}
                  onPress={abrirModalFab}
                  activeOpacity={0.7}
                >
                  <Text style={styles.fabIcon}>+</Text>
                </TouchableOpacity>
              )}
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
                    Selecciona la fecha que desea modificar
                  </Text>
                  <TouchableOpacity
                    style={styles.datePickerButton}
                    onPress={() => setShowDatePicker(true)}
                  >
                    <Text style={styles.datePickerButtonText}>
                      {formatFecha(
                        fechaTemporalSeleccionada.toISOString().split("T")[0]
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

          {/* TimePicker global */}
          {showTimePicker.visible && (
            <DateTimePicker
              value={
                showTimePicker.index !== null
                  ? registrosPorLabor[obtenerClaveLabor(laborSeleccionada!)]?.[
                    showTimePicker.index
                  ]?.horaTemporal || new Date()
                  : new Date()
              }
              mode="time"
              display={Platform.OS === "ios" ? "spinner" : "default"}
              onChange={onHoraChange}
            />
          )}

          {/* Modal del FAB */}
          {renderModalFab()}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, backgroundColor: "#f2f2f2" },
  loadingContainer: { flex: 1, justifyContent: "center", alignItems: "center" },
  pickerContainer: {
    backgroundColor: "#fff",
    borderRadius: 12,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 5,
    elevation: 3,
  },
  picker: { height: 50 },
  card: {
    backgroundColor: "#fff",
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 5,
    elevation: 3,
  },
  title: { fontSize: 18, fontWeight: "bold", color: "#333" },
  subtitle: { fontSize: 14, color: "#666", marginBottom: 6 },
  centerInfo: { fontSize: 14, color: "#333" },
  bold: { fontWeight: "bold" },
  emptyText: {
    marginTop: 12,
    textAlign: "center",
    color: "#666",
    fontSize: 16,
  },
  modalContainer: { flex: 1, backgroundColor: "#f2f2f2" },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#1b5e20",
    paddingHorizontal: 15,
    paddingVertical: 15,
    paddingTop: 15,
  },
  modalTitle: { fontSize: 20, fontWeight: "bold", color: "#fff", flex: 1 },
  closeButton: { padding: 5 },
  closeButtonText: { fontSize: 24, color: "#fff", fontWeight: "bold" },
  fechaSelector: {
    backgroundColor: "#fff",
    marginHorizontal: 16,
    marginTop: 16,
    padding: 15,
    borderRadius: 12,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 5,
    elevation: 3,
  },
  fechaLabel: { fontSize: 16, color: "#333", fontWeight: "500" },
  tabContainer: { flex: 1, padding: 16 },
  tabHeaders: {
    flexDirection: "row",
    backgroundColor: "#fff",
    borderRadius: 12,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 5,
    elevation: 3,
    marginBottom: 16,
  },
  tabHeader: {
    flex: 1,
    paddingVertical: 15,
    paddingHorizontal: 20,
    alignItems: "center",
    borderRadius: 12,
  },
  tabHeaderActive: { backgroundColor: "#1b5e20" },
  tabHeaderSalida: { backgroundColor: "#9a0f00ff" },
  tabHeaderText: { fontSize: 16, fontWeight: "bold", color: "#666" },
  tabHeaderTextActive: { color: "#fff" },
  tabContent: {
    flex: 1,
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 16,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 5,
    elevation: 3,
  },
  emptyTabText: {
    textAlign: "center",
    color: "#666",
    fontStyle: "italic",
    marginTop: 20,
  },
  registroCard: {
    backgroundColor: "#f8f9fa",
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    borderLeftWidth: 4,
    borderLeftColor: "#1b5e20",
  },
  nombreTrabajador: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#333",
    marginBottom: 12,
  },
  horarioRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  horarioInfo: { flex: 1, marginRight: 16 },
  horarioLabel: {
    fontSize: 14,
    color: "#666",
    marginBottom: 4,
    fontWeight: "500",
  },
  horarioTexto: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#1b5e20",
    minWidth: 80,
    textAlign: "center",
  },
  horaButton: {
    padding: 10,
    backgroundColor: "#e8f5e8",
    borderRadius: 8,
    alignItems: "center",
  },
  timePickerContainer: { alignItems: "center", marginVertical: 10 },
  botonesContainer: { flexDirection: "row", gap: 8 },
  botonModificar: {
    backgroundColor: "#2196F3",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 6,
  },
  botonEliminar: {
    backgroundColor: "#f44336",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 6,
  },
  botonGuardar: {
    backgroundColor: "#4CAF50",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 6,
  },
  botonCancelar: {
    backgroundColor: "#757575",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 6,
  },
  botonDisabled: { opacity: 0.6 },
  textoBotonModificar: { color: "#fff", fontSize: 12, fontWeight: "bold" },
  textoBotonEliminar: { color: "#fff", fontSize: 12, fontWeight: "bold" },
  textoBotonGuardar: { color: "#fff", fontSize: 12, fontWeight: "bold" },
  textoBotonCancelar: { color: "#fff", fontSize: 12, fontWeight: "bold" },
  modalFechaOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalFechaContainer: {
    backgroundColor: "#fff",
    borderRadius: 12,
    width: "90%",
    maxWidth: 400,
    shadowColor: "#000",
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 10,
  },
  modalFechaHeader: {
    backgroundColor: "#1b5e20",
    paddingVertical: 15,
    paddingHorizontal: 20,
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
  },
  modalFechaTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#fff",
    textAlign: "center",
  },
  modalFechaContent: { padding: 20 },
  fechaInstruccion: {
    fontSize: 16,
    color: "#333",
    textAlign: "center",
    marginBottom: 20,
  },
  datePickerButton: {
    backgroundColor: "#f8f9fa",
    padding: 15,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#ddd",
    marginBottom: 20,
  },
  datePickerButtonText: {
    fontSize: 16,
    color: "#333",
    textAlign: "center",
    fontWeight: "500",
  },
  modalFechaButtons: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 10,
  },
  modalFechaButton: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 8,
    alignItems: "center",
  },
  cancelButton: {
    backgroundColor: "#f8f9fa",
    borderWidth: 1,
    borderColor: "#ddd",
  },
  cancelButtonText: { fontSize: 16, color: "#666", fontWeight: "600" },
  confirmButton: { backgroundColor: "#1b5e20" },
  confirmButtonText: { fontSize: 16, color: "#fff", fontWeight: "600" },
  fab: {
    position: "absolute",
    bottom: 30,
    right: 30,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "#1b5e20",
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 6,
  },
  fabIcon: {
    fontSize: 28,
    color: "#fff",
    fontWeight: "bold",
  },

  // NUEVOS ESTILOS PARA EL FAB MODAL
  modalFabOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalFabContent: {
    width: "95%",
    maxHeight: "90%",
    backgroundColor: "#fff",
    borderRadius: 16,
    shadowColor: "#000",
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 10,
  },
  modalFabHeader: {
    backgroundColor: "#1b5e20",
    paddingVertical: 15,
    paddingHorizontal: 20,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  modalFabTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#fff",
    flex: 1,
  },
  closeFabHeaderButton: {
    padding: 5,
    borderRadius: 15,
    backgroundColor: "rgba(255,255,255,0.2)",
  },
  closeFabHeaderText: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "bold",
  },
  formContainer: {
    padding: 20,
  },
  formField: {
    marginBottom: 20,
  },
  formLabel: {
    fontSize: 16,
    fontWeight: "600",
    color: "#333",
    marginBottom: 8,
  },

  // Búsqueda de usuarios
  userSearchInput: {
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    backgroundColor: "#f9f9f9",
  },
  userSearchResults: {
    marginTop: 8,
    backgroundColor: "#fff",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#ddd",
    maxHeight: 200,
  },
  userSearchList: {
    maxHeight: 180,
  },
  usuarioItem: {
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#f0f0f0",
  },
  usuarioInfo: {
    flex: 1,
  },
  usuarioNombre: {
    fontSize: 16,
    fontWeight: "600",
    color: "#333",
    marginBottom: 4,
  },
  usuarioRut: {
    fontSize: 14,
    color: "#666",
    marginBottom: 2,
  },
  usuarioId: {
    fontSize: 12,
    color: "#999",
  },
  loadingUserContainer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  loadingUserText: {
    marginLeft: 10,
    color: "#666",
  },
  noUsersText: {
    textAlign: "center",
    color: "#666",
    padding: 20,
    fontStyle: "italic",
  },

  // Usuario seleccionado
  selectedUserContainer: {
    marginTop: 10,
    padding: 12,
    backgroundColor: "#e8f5e8",
    borderRadius: 8,
    borderLeftWidth: 4,
    borderLeftColor: "#1b5e20",
  },
  selectedUserLabel: {
    fontSize: 14,
    color: "#1b5e20",
    fontWeight: "600",
    marginBottom: 4,
  },
  selectedUserName: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#333",
    marginBottom: 2,
  },
  selectedUserId: {
    fontSize: 12,
    color: "#666",
  },

  // Selector de tipo (Entrada/Salida)
  tipoContainer: {
    flexDirection: "row",
    borderRadius: 8,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#ddd",
  },
  tipoButton: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: "#f9f9f9",
    alignItems: "center",
  },
  tipoButtonActive: {
    backgroundColor: "#1b5e20",
  },
  tipoButtonActiveSalida: {
    backgroundColor: "#9a0f00ff",
  },
  tipoButtonText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#666",
  },
  tipoButtonTextActive: {
    color: "#fff",
  },

  // Selector de hora
  horaFormButton: {
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 8,
    padding: 15,
    backgroundColor: "#f9f9f9",
    alignItems: "center",
  },
  horaFormText: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#1b5e20",
  },

  // Información adicional
  infoContainer: {
    backgroundColor: "#f8f9fa",
    padding: 12,
    borderRadius: 8,
    marginBottom: 20,
  },
  infoText: {
    fontSize: 14,
    color: "#333",
    marginBottom: 4,
  },
  infoLabel: {
    fontWeight: "600",
    color: "#1b5e20",
  },

  // Botones de acción
  formActions: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
  },
  cancelarButton: {
    flex: 1,
    paddingVertical: 14,
    paddingHorizontal: 20,
    backgroundColor: "#f8f9fa",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#ddd",
    alignItems: "center",
  },
  cancelarButtonText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#666",
  },
  guardarButton: {
    flex: 1,
    paddingVertical: 14,
    paddingHorizontal: 20,
    backgroundColor: "#1b5e20",
    borderRadius: 8,
    alignItems: "center",
  },
  guardarButtonDisabled: {
    backgroundColor: "#ccc",
  },
  guardarButtonText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#fff",
  },

  // NUEVOS ESTILOS PARA EL BUSCADOR DE PERSONAS
  buscadorPersonaContainer: {
    backgroundColor: "#fff",
    marginHorizontal: 15,
    marginTop: 10, // AÑADIDO: espacio superior
    marginBottom: 15,
    borderRadius: 8,
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    flexDirection: "row",
    alignItems: "center",
  },
  buscadorPersonaInput: {
    flex: 1,
    paddingHorizontal: 15,
    paddingVertical: 12,
    fontSize: 16,
    color: "#333",
  },
  limpiarBusquedaButton: {
    padding: 10,
    marginRight: 5,
  },
  limpiarBusquedaText: {
    color: "#666",
    fontSize: 16,
    fontWeight: "bold",
  },
});
