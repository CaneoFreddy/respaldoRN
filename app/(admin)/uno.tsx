import React, { useState } from "react";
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
} from "react-native";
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

  const abrirModal = (item: Usuario) => {
    setSelectedItem(item);
  };

  const cerrarModal = () => {
    setSelectedItem(null);
  };

  const abrirModalNfc = () => {
    setShowNfcModal(true);
  };

  const cerrarModalNfc = () => {
    setShowNfcModal(false);
  };

  const vincularPulsera = () => {
    // Aquí irá la lógica para vincular la pulsera
    console.log("Vinculando pulsera");
    cerrarModalNfc();
  };

  const renderUserItem: ListRenderItem<Usuario> = ({ item }) => (
    <TouchableOpacity style={styles.userItem} onPress={() => abrirModal(item)}>
      <View style={styles.userInfo}>
        <Text style={styles.userName}>{item.full_name}</Text>
        <Text style={styles.userRut}>RUT: {item.rut}</Text>
        {/* {item.person_id && (
          <Text style={styles.userId}>ID: {item.person_id}</Text>
        )} */}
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

          <TouchableOpacity style={styles.closeButton} onPress={cerrarModal}>
            <Text style={styles.closeButtonText}>Cerrar</Text>
          </TouchableOpacity>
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
            <Text style={styles.nfcModalTitle}>Vincular Pulsera</Text>

            <View style={styles.nfcInfoContainer}>
              <Text style={styles.nfcInfoText}>
                <Text style={styles.nfcInfoLabel}>ID Pulsera: </Text>
              </Text>
            </View>

            <View style={styles.nfcButtonsContainer}>
              <TouchableOpacity
                style={styles.nfcCancelButton}
                onPress={cerrarModalNfc}
              >
                <Text style={styles.nfcCancelButtonText}>Cerrar</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.nfcVincularButton}
                onPress={vincularPulsera}
              >
                <Text style={styles.nfcVincularButtonText}>
                  Vincular Pulsera
                </Text>
              </TouchableOpacity>
            </View>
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
  nfcInfoContainer: {
    marginBottom: 20,
    paddingVertical: 10,
  },
  nfcInfoText: {
    fontSize: 16,
    color: "#333",
  },
  nfcInfoLabel: {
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
  nfcVincularButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
  },
});