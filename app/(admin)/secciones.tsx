import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Modal, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import SeccionesMovilService from '../../hooks/seccionesMovilService';
import AuthService from '../../hooks/AuthService';

type Labor = { id_labor: number; labor: string };
type Seccion = { id_seccion: number; nombre: string; labores: Array<{ id_labor: number }> };

export default function SeccionesMovilScreen() {
  const [secciones, setSecciones] = useState<Seccion[]>([]);
  const [labores, setLabores] = useState<Labor[]>([]);
  const [cargando, setCargando] = useState(true);
  const [modal, setModal] = useState(false);
  const [edicion, setEdicion] = useState<Seccion | null>(null);
  const [nombre, setNombre] = useState('');
  const [seleccionadas, setSeleccionadas] = useState<number[]>([]);

  const cargar = useCallback(async () => {
    try {
      setCargando(true);
      const [seccionesData, token] = await Promise.all([SeccionesMovilService.get(), AuthService.getToken()]);
      const response = await fetch('http://186.103.213.115:50940/rdt/labores/get_labores', { headers: { 'x-token': token || '' } });
      const data = await response.json();
      setSecciones(seccionesData);
      setLabores((data.labores || []).filter((labor: any) => labor.estado).map((labor: any) => ({ id_labor: labor.id_labor, labor: labor.labor })));
    } catch (error: any) { Alert.alert('Error', error.message || 'No fue posible cargar las secciones'); }
    finally { setCargando(false); }
  }, []);
  useEffect(() => { cargar(); }, [cargar]);

  const abrir = (seccion: Seccion | null = null) => {
    setEdicion(seccion); setNombre(seccion?.nombre || ''); setSeleccionadas(seccion?.labores.map((x) => x.id_labor) || []); setModal(true);
  };
  const guardar = async () => {
    if (!nombre.trim()) return Alert.alert('Falta nombre', 'Indica el nombre de la sección.');
    try { await SeccionesMovilService.save({ id_seccion: edicion?.id_seccion, nombre, labores: seleccionadas }); setModal(false); cargar(); }
    catch (error: any) { Alert.alert('Error', error.message); }
  };
  const eliminar = (seccion: Seccion) => Alert.alert('Eliminar sección', `¿Eliminar "${seccion.nombre}"?`, [
    { text: 'Cancelar', style: 'cancel' }, { text: 'Eliminar', style: 'destructive', onPress: async () => { await SeccionesMovilService.remove(seccion.id_seccion); cargar(); } }
  ]);

  if (cargando) return <View style={styles.center}><ActivityIndicator size="large" color="#007c53" /></View>;
  return <View style={styles.container}>
    <Text style={styles.help}>Agrupa labores existentes solo para ordenarlas visualmente en la app del operador.</Text>
    <TouchableOpacity style={styles.primary} onPress={() => abrir()}><Text style={styles.primaryText}>+ Nueva sección</Text></TouchableOpacity>
    <FlatList data={secciones} keyExtractor={(x) => String(x.id_seccion)} ListEmptyComponent={<Text style={styles.empty}>Aún no hay secciones creadas.</Text>}
      renderItem={({ item }) => <View style={styles.card}><Text style={styles.title}>{item.nombre}</Text><Text style={styles.detail}>{item.labores.length} labores agrupadas</Text><View style={styles.row}><TouchableOpacity onPress={() => abrir(item)}><Text style={styles.action}>Editar</Text></TouchableOpacity><TouchableOpacity onPress={() => eliminar(item)}><Text style={styles.delete}>Eliminar</Text></TouchableOpacity></View></View>} />
    <Modal visible={modal} animationType="slide"><View style={styles.modal}><Text style={styles.modalTitle}>{edicion ? 'Editar sección' : 'Nueva sección'}</Text><TextInput style={styles.input} placeholder="Ej. Nocturno" value={nombre} onChangeText={setNombre} />
      <Text style={styles.subtitle}>Labores incluidas</Text><FlatList data={labores} keyExtractor={(x) => String(x.id_labor)} renderItem={({ item }) => { const activa = seleccionadas.includes(item.id_labor); return <TouchableOpacity style={[styles.labor, activa && styles.laborActive]} onPress={() => setSeleccionadas((actual) => activa ? actual.filter((id) => id !== item.id_labor) : [...actual, item.id_labor])}><Text style={styles.laborText}>{activa ? '✓ ' : ''}{item.labor}</Text></TouchableOpacity>; }} />
      <View style={styles.row}><TouchableOpacity onPress={() => setModal(false)}><Text style={styles.action}>Cancelar</Text></TouchableOpacity><TouchableOpacity style={styles.primary} onPress={guardar}><Text style={styles.primaryText}>Guardar</Text></TouchableOpacity></View>
    </View></Modal>
  </View>;
}
const styles = StyleSheet.create({ container:{flex:1,padding:16,backgroundColor:'#fff'},center:{flex:1,justifyContent:'center'},help:{color:'#5d6b63',marginBottom:14},primary:{backgroundColor:'#007c53',padding:12,borderRadius:8,alignSelf:'flex-start'},primaryText:{color:'#fff',fontWeight:'bold'},card:{padding:16,borderWidth:1,borderColor:'#e0e0e0',borderRadius:10,marginTop:12},title:{fontSize:18,fontWeight:'bold'},detail:{color:'#666',marginTop:5},row:{flexDirection:'row',gap:22,alignItems:'center',marginTop:14},action:{color:'#007c53',fontWeight:'bold'},delete:{color:'#c62828',fontWeight:'bold'},empty:{textAlign:'center',marginTop:35,color:'#666'},modal:{flex:1,padding:20,paddingTop:55},modalTitle:{fontSize:23,fontWeight:'bold'},subtitle:{fontWeight:'bold',marginTop:18,marginBottom:8},input:{borderWidth:1,borderColor:'#bbb',borderRadius:8,padding:12,marginTop:16},labor:{padding:13,borderBottomWidth:1,borderBottomColor:'#eee'},laborActive:{backgroundColor:'#e6f4ed'},laborText:{fontSize:16} });
