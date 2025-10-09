import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Switch,
  RefreshControl,
  ListRenderItem,
  Platform,
  Alert,
} from "react-native";
import NfcManager, { NfcTech, Ndef } from "react-native-nfc-manager";
import { useUsuarios } from "../../hooks/useUsuarios";

// Definir la interfaz para el tipo de usuario
interface Usuario {
  person_id?: number | string;
  full_name: string;
  rut: string;
}

export default function UserSearchScreen() {
  const {
    results,
    isLoading,
    isBusquedaPorNombre,
    setIsBusquedaPorNombre,
    handleInput,
    handleRefresh,
  } = useUsuarios();

  const [selectedItem, setSelectedItem] = useState<Usuario | null>(null);
  const [searchText, setSearchText] = useState("");
  const [showNfcModal, setShowNfcModal] = useState(false);
  const [nfcId, setNfcId] = useState<string>(""); // ID del hardware NFC
  const [personIdLeido, setPersonIdLeido] = useState<string>(""); // Person ID escrito en la pulsera
  const [isReadingNfc, setIsReadingNfc] = useState(false);
  const [isWritingNfc, setIsWritingNfc] = useState(false);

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

    // Cleanup al desmontar el componente
    return () => {
      NfcManager.cancelTechnologyRequest().catch(() => {});
    };
  }, []);

  const abrirModal = (item: Usuario) => {
    setSelectedItem(item);
  };

  const cerrarModal = () => {
    setSelectedItem(null);
  };

  const abrirModalNfc = () => {
    setShowNfcModal(true);
    setNfcId("");
    setPersonIdLeido("");
  };

  const cerrarModalNfc = () => {
    setShowNfcModal(false);
    setNfcId("");
    setPersonIdLeido("");
    setIsReadingNfc(false);
    setIsWritingNfc(false);
    // Cancelar cualquier lectura pendiente
    NfcManager.cancelTechnologyRequest().catch(() => {});
  };

  const leerPulsera = async () => {
    try {
      setIsReadingNfc(true);
      
      // Verificar si NFC está soportado
      const supported = await NfcManager.isSupported();
      if (!supported) {
        Alert.alert(
          "NFC no disponible",
          "Este dispositivo no soporta NFC o está deshabilitado"
        );
        setIsReadingNfc(false);
        return;
      }

      // Verificar si NFC está habilitado
      const enabled = await NfcManager.isEnabled();
      if (!enabled) {
        Alert.alert(
          "NFC deshabilitado",
          "Por favor, habilita NFC en la configuración de tu dispositivo"
        );
        setIsReadingNfc(false);
        return;
      }

      console.log("Iniciando lectura NFC...");

      // Solicitar tecnología NFC
      await NfcManager.requestTechnology(NfcTech.Ndef);

      // Leer el tag
      const tag = await NfcManager.getTag();
      console.log("Tag detectado:", tag);

      if (tag) {
        // Obtener el ID del tag (generalmente en formato hexadecimal)
        const tagId = tag.id || "ID no disponible";
        console.log("ID del Tag:", tagId);
        
        setNfcId(tagId);
        
        // Leer el contenido NDEF si existe
        let personIdEncontrado = "";
        if (tag.ndefMessage && tag.ndefMessage.length > 0) {
          try {
            const ndefRecord = tag.ndefMessage[0];
            const payload = ndefRecord.payload;
            
            // Decodificar el payload
            if (payload && payload.length > 0) {
              // Verificar si es un Text Record (TNF = 0x01, Type = "T")
              // El primer byte del payload contiene info del idioma
              const languageCodeLength = payload[0] & 0x3F;
              
              // Extraer el texto (saltando el código de idioma)
              const textBytes = payload.slice(1 + languageCodeLength);
              personIdEncontrado = String.fromCharCode(...textBytes);
              
              console.log("Person ID leído de la pulsera:", personIdEncontrado);
              setPersonIdLeido(personIdEncontrado);
            }
          } catch (error) {
            console.warn("Error decodificando NDEF:", error);
            setPersonIdLeido("");
          }
        } else {
          console.log("No hay mensaje NDEF en esta pulsera");
          setPersonIdLeido("");
        }
        
        Alert.alert(
          "Pulsera detectada",
          `ID Hardware: ${tagId}${personIdEncontrado ? `\nPerson ID: ${personIdEncontrado}` : '\nSin Person ID vinculado'}`,
          [{ text: "OK" }]
        );
      }

      // Cancelar la solicitud de tecnología
      await NfcManager.cancelTechnologyRequest();
      setIsReadingNfc(false);

    } catch (error) {
      console.warn("Error leyendo NFC:", error);
      
      let errorMessage = "No se pudo leer la pulsera. ";
      
      if (error instanceof Error) {
        if (error.message.includes("cancelled")) {
          errorMessage += "Lectura cancelada.";
        } else if (error.message.includes("timeout")) {
          errorMessage += "Tiempo de espera agotado.";
        } else {
          errorMessage += error.message;
        }
      }
      
      Alert.alert("Error", errorMessage);
      
      // Asegurarse de cancelar la solicitud en caso de error
      await NfcManager.cancelTechnologyRequest().catch(() => {});
      setIsReadingNfc(false);
    }
  };

  const escribirEnPulsera = async (personId: string | number) => {
    try {
      setIsWritingNfc(true);
      
      // Verificar si NFC está soportado
      const supported = await NfcManager.isSupported();
      if (!supported) {
        Alert.alert(
          "NFC no disponible",
          "Este dispositivo no soporta NFC o está deshabilitado"
        );
        setIsWritingNfc(false);
        return false;
      }

      // Verificar si NFC está habilitado
      const enabled = await NfcManager.isEnabled();
      if (!enabled) {
        Alert.alert(
          "NFC deshabilitado",
          "Por favor, habilita NFC en la configuración de tu dispositivo"
        );
        setIsWritingNfc(false);
        return false;
      }

      console.log("Iniciando escritura NFC...");
      console.log("Person ID a escribir:", personId);

      // Solicitar tecnología NFC
      await NfcManager.requestTechnology(NfcTech.Ndef);

      // Convertir el person_id a string
      const personIdStr = personId.toString();

      // Crear el mensaje NDEF con el person_id
      const bytes = Ndef.encodeMessage([
        Ndef.textRecord(personIdStr)
      ]);

      if (!bytes) {
        throw new Error("No se pudo codificar el mensaje NDEF");
      }

      // Escribir en el tag
      await NfcManager.ndefHandler.writeNdefMessage(bytes);
      
      console.log("Escritura exitosa");

      // Cancelar la solicitud de tecnología
      await NfcManager.cancelTechnologyRequest();
      setIsWritingNfc(false);

      Alert.alert(
        "Éxito",
        `La pulsera ha sido vinculada exitosamente.\nPerson ID: ${personIdStr}`,
        [{ text: "OK" }]
      );

      return true;

    } catch (error) {
      console.warn("Error escribiendo en NFC:", error);
      
      let errorMessage = "No se pudo escribir en la pulsera. ";
      
      if (error instanceof Error) {
        if (error.message.includes("cancelled")) {
          errorMessage += "Escritura cancelada.";
        } else if (error.message.includes("timeout")) {
          errorMessage += "Tiempo de espera agotado.";
        } else if (error.message.includes("read-only")) {
          errorMessage += "La pulsera es de solo lectura.";
        } else {
          errorMessage += error.message;
        }
      }
      
      Alert.alert("Error", errorMessage);
      
      // Asegurarse de cancelar la solicitud en caso de error
      await NfcManager.cancelTechnologyRequest().catch(() => {});
      setIsWritingNfc(false);
      return false;
    }
  };

  const vincularPulseraDesdeModal = () => {
    if (!selectedItem || !selectedItem.person_id) {
      Alert.alert(
        "Error",
        "No se puede vincular la pulsera sin un ID de usuario válido"
      );
      return;
    }

    Alert.alert(
      "Vincular Pulsera",
      `¿Deseas vincular la pulsera al usuario?\n\nNombre: ${selectedItem.full_name}\nRUT: ${selectedItem.rut}\nID: ${selectedItem.person_id}\n\nAcerca la pulsera NFC al dispositivo cuando presiones "Continuar".`,
      [
        { text: "Cancelar", style: "cancel" },
        { 
          text: "Continuar", 
          onPress: async () => {
            const success = await escribirEnPulsera(selectedItem.person_id!);
            if (success) {
              // Cerrar el modal después de vincular exitosamente
              cerrarModal();
            }
          }
        }
      ]
    );
  };



  const renderUserItem: ListRenderItem<Usuario> = ({ item }) => (
    <TouchableOpacity style={styles.userItem} onPress={() => abrirModal(item)}>
      <View style={styles.userInfo}>
        <Text style={styles.userName}>{item.full_name}</Text>
        <Text style={styles.userRut}>RUT: {item.rut}</Text>
      </View>
    </TouchableOpacity>
  );

  const renderModal = () => {
    if (!selectedItem) return null;

    return (
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <Text style={styles.modalTitle}>Detalles del Usuario</Text>

          <View style={styles.userDetails}>
            <Text style={styles.detailText}>
              <Text style={styles.detailLabel}>Nombre: </Text>
              {selectedItem.full_name}
            </Text>

            <Text style={styles.detailText}>
              <Text style={styles.detailLabel}>RUT: </Text>
              {selectedItem.rut}
            </Text>

            {selectedItem.person_id && (
              <Text style={styles.detailText}>
                <Text style={styles.detailLabel}>ID: </Text>
                {selectedItem.person_id}
              </Text>
            )}
          </View>

          {isWritingNfc && (
            <View style={styles.writingContainer}>
              <ActivityIndicator size="large" color="#007c53ff" />
              <Text style={styles.writingText}>
                Acerca la pulsera al dispositivo...
              </Text>
            </View>
          )}

          <View style={styles.modalButtonsContainer}>
            <TouchableOpacity 
              style={styles.vincularPulseraButton} 
              onPress={vincularPulseraDesdeModal}
              disabled={isWritingNfc}
            >
              <View style={styles.nfcIconSmall}>
                <View style={styles.nfcWave1Small} />
                <View style={styles.nfcWave2Small} />
                <View style={styles.nfcCenterSmall} />
              </View>
              <Text style={styles.vincularPulseraButtonText}>
                {isWritingNfc ? "Vinculando..." : "Vincular Pulsera NFC"}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={styles.closeButton} 
              onPress={cerrarModal}
              disabled={isWritingNfc}
            >
              <Text style={styles.closeButtonText}>Cerrar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  };

  // DEBUG: ver en consola lo que se está filtrando
  console.log("🔎 Usuarios filtrados:", results);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Buscar Personal</Text>

      {/* Toggle para tipo de búsqueda */}
      <View style={styles.searchToggle}>
        <Text style={styles.toggleLabel}>
          Buscar {isBusquedaPorNombre ? "por nombre" : "por rut"}
        </Text>
        <Switch
          value={isBusquedaPorNombre}
          onValueChange={setIsBusquedaPorNombre}
          trackColor={{ false: "#767577", true: "#767577" }}
          thumbColor={isBusquedaPorNombre ? "#007c53ff" : "#007AFF"}
        />
      </View>

      {/* Barra de búsqueda */}
      <TextInput
        style={styles.searchInput}
        placeholder={
          isBusquedaPorNombre ? "Buscar por nombre..." : "Buscar por RUT..."
        }
        value={searchText}
        onChangeText={(text) => {
          setSearchText(text);
          handleInput(text);
        }}
        autoCapitalize="none"
        autoCorrect={false}
      />

      {/* Lista de usuarios */}
      {isLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#007AFF" />
          <Text style={styles.loadingText}>Cargando usuarios...</Text>
        </View>
      ) : (
        <FlatList<Usuario>
          data={results}
          renderItem={renderUserItem}
          keyExtractor={(item, index) =>
            item.person_id?.toString() || item.rut || index.toString()
          }
          style={styles.userList}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={isLoading}
              onRefresh={handleRefresh}
              colors={["#007AFF"]}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>No se encontraron usuarios</Text>
            </View>
          }
        />
      )}

      {/* Modal */}
      {renderModal()}

      {/* Botón flotante NFC */}
      <TouchableOpacity style={styles.nfcButton} onPress={abrirModalNfc}>
        <View style={styles.nfcIconContainer}>
          <View style={styles.nfcWave1} />
          <View style={styles.nfcWave2} />
          <View style={styles.nfcWave3} />
          <View style={styles.nfcCenter} />
        </View>
      </TouchableOpacity>

      {/* Modal NFC */}
      {showNfcModal && (
        <View style={styles.modalOverlay}>
          <View style={styles.nfcModalContent}>
            <Text style={styles.nfcModalTitle}>Vincular Pulsera NFC</Text>

            {isReadingNfc && (
              <View style={styles.nfcReadingContainer}>
                <ActivityIndicator size="large" color="#007c53ff" />
                <Text style={styles.nfcReadingText}>
                  Acerca la pulsera al dispositivo...
                </Text>
              </View>
            )}

            <View style={styles.nfcInfoContainer}>
              <Text style={styles.nfcInfoText}>
                <Text style={styles.nfcInfoLabel}>ID Hardware: </Text>
                {nfcId || "Sin lectura"}
              </Text>
              <Text style={styles.nfcInfoText}>
                <Text style={styles.nfcInfoLabel}>Person ID: </Text>
                {personIdLeido || "Sin vincular"}
              </Text>
            </View>

            <TouchableOpacity
              style={[
                styles.nfcReadButton,
                isReadingNfc && styles.nfcReadButtonDisabled
              ]}
              onPress={leerPulsera}
              disabled={isReadingNfc}
            >
              <Text style={styles.nfcReadButtonText}>
                {isReadingNfc ? "Leyendo..." : "Leer Pulsera"}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.nfcCloseButtonFull}
              onPress={cerrarModalNfc}
            >
              <Text style={styles.nfcCloseButtonFullText}>Cerrar</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f5f5f5",
    padding: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#333",
    marginBottom: 20,
    textAlign: "center",
  },
  searchToggle: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 15,
    paddingHorizontal: 5,
  },
  toggleLabel: {
    fontSize: 16,
    color: "#333",
    fontWeight: "500",
  },
  searchInput: {
    backgroundColor: "#fff",
    padding: 15,
    borderRadius: 10,
    fontSize: 16,
    borderWidth: 1,
    borderColor: "#ddd",
    marginBottom: 15,
  },
  userList: {
    flex: 1,
  },
  userItem: {
    backgroundColor: "#fff",
    padding: 15,
    marginBottom: 10,
    borderRadius: 10,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  userInfo: {
    flex: 1,
  },
  userName: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#333",
    marginBottom: 5,
  },
  userRut: {
    fontSize: 14,
    color: "#666",
    marginBottom: 2,
  },
  userId: {
    fontSize: 12,
    color: "#999",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: "#666",
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingTop: 50,
  },
  emptyText: {
    fontSize: 16,
    color: "#666",
    textAlign: "center",
  },
  // Modal styles
  modalOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
    zIndex: 1000,
  },
  modalContent: {
    backgroundColor: "#fff",
    margin: 20,
    padding: 20,
    borderRadius: 15,
    width: "90%",
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#333",
    marginBottom: 20,
    textAlign: "center",
  },
  userDetails: {
    marginBottom: 20,
  },
  detailText: {
    fontSize: 16,
    color: "#333",
    marginBottom: 8,
  },
  detailLabel: {
    fontWeight: "bold",
  },
  modalButtonsContainer: {
    gap: 10,
  },
  vincularPulseraButton: {
    backgroundColor: "#007c53ff",
    padding: 15,
    borderRadius: 8,
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "center",
    gap: 10,
  },
  vincularPulseraButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
  },
  closeButton: {
    backgroundColor: "#007AFF",
    padding: 15,
    borderRadius: 8,
    alignItems: "center",
  },
  closeButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
  },
  writingContainer: {
    alignItems: "center",
    marginBottom: 20,
    padding: 15,
    backgroundColor: "#f0f9ff",
    borderRadius: 8,
  },
  writingText: {
    marginTop: 10,
    fontSize: 14,
    color: "#007c53ff",
    textAlign: "center",
    fontWeight: "500",
  },
  // Botón flotante NFC
  nfcButton: {
    position: "absolute",
    bottom: 30,
    right: 30,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "#007c53ff",
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 8,
  },
  nfcIconContainer: {
    width: 35,
    height: 35,
    justifyContent: "center",
    alignItems: "center",
    position: "relative",
  },
  nfcCenter: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#fff",
    position: "absolute",
  },
  nfcWave1: {
    width: 15,
    height: 15,
    borderRadius: 7.5,
    borderWidth: 2,
    borderColor: "#fff",
    position: "absolute",
  },
  nfcWave2: {
    width: 23,
    height: 23,
    borderRadius: 11.5,
    borderWidth: 2,
    borderColor: "#fff",
    position: "absolute",
  },
  nfcWave3: {
    width: 31,
    height: 31,
    borderRadius: 15.5,
    borderWidth: 2,
    borderColor: "#fff",
    position: "absolute",
  },
  // Icono NFC pequeño para el botón
  nfcIconSmall: {
    width: 20,
    height: 20,
    justifyContent: "center",
    alignItems: "center",
    position: "relative",
  },
  nfcCenterSmall: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#fff",
    position: "absolute",
  },
  nfcWave1Small: {
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: "#fff",
    position: "absolute",
  },
  nfcWave2Small: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: "#fff",
    position: "absolute",
  },
  // Modal NFC
  nfcModalContent: {
    backgroundColor: "#fff",
    margin: 20,
    padding: 25,
    borderRadius: 15,
    width: "85%",
  },
  nfcModalTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#333",
    marginBottom: 20,
    textAlign: "center",
  },
  nfcReadingContainer: {
    alignItems: "center",
    marginBottom: 20,
  },
  nfcReadingText: {
    marginTop: 10,
    fontSize: 14,
    color: "#666",
    textAlign: "center",
  },
  nfcInfoContainer: {
    marginBottom: 20,
    paddingVertical: 10,
    backgroundColor: "#f8f8f8",
    paddingHorizontal: 15,
    borderRadius: 8,
  },
  nfcInfoText: {
    fontSize: 16,
    color: "#333",
    marginBottom: 8,
  },
  nfcInfoLabel: {
    fontWeight: "bold",
  },
  nfcReadButton: {
    backgroundColor: "#007AFF",
    padding: 15,
    borderRadius: 8,
    alignItems: "center",
    marginBottom: 15,
  },
  nfcReadButtonDisabled: {
    backgroundColor: "#cccccc",
  },
  nfcReadButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
  },
  nfcCloseButtonFull: {
    backgroundColor: "#f5f5f5",
    padding: 15,
    borderRadius: 8,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#ddd",
  },
  nfcCloseButtonFullText: {
    color: "#333",
    fontSize: 16,
    fontWeight: "bold",
  },
  nfcButtonsContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 10,
  },
  nfcCancelButton: {
    flex: 1,
    backgroundColor: "#f5f5f5",
    padding: 15,
    borderRadius: 8,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#ddd",
  },
  nfcCancelButtonText: {
    color: "#333",
    fontSize: 16,
    fontWeight: "bold",
  },
  nfcVincularButton: {
    flex: 1,
    backgroundColor: "#007c53ff",
    padding: 15,
    borderRadius: 8,
    alignItems: "center",
  },
  nfcVincularButtonDisabled: {
    backgroundColor: "#cccccc",
  },
  nfcVincularButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
  },
});