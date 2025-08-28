// hooks/useUsuarios.js
import { useState, useEffect } from 'react';
import UsuariosService from '../hooks/Usuarios'; // 👈 ojo, apunta al service real

export const useUsuarios = () => {
  const [data, setData] = useState([]);
  const [results, setResults] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isBusquedaPorNombre, setIsBusquedaPorNombre] = useState(true);

  useEffect(() => {
    getGrupos();
  }, []);

  const getGrupos = async () => {
    try {
      setIsLoading(true);
      const result = await UsuariosService.getPersonal();

      console.log("👉 Respuesta del servicio getPersonal:", result);

      if (result.success && Array.isArray(result.personal)) {
        setData(result.personal);
        setResults(result.personal);
      } else {
        setData([]);
        setResults([]);
      }
    } catch (error) {
      console.error("❌ Error en getGrupos:", error);
      setData([]);
      setResults([]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleInput = (query) => {
    const searchQuery = query.toLowerCase();
    const filtered = data.filter((d) =>
      isBusquedaPorNombre
        ? d.full_name?.toLowerCase().includes(searchQuery)
        : d.rut?.toLowerCase().includes(searchQuery)
    );
    setResults(filtered);
  };

  const handleRefresh = async () => {
    UsuariosService.clearCache();
    await getGrupos();
  };

  return {
    data,
    results,
    isLoading,
    isBusquedaPorNombre,
    setIsBusquedaPorNombre,
    handleInput,
    handleRefresh,
    getGrupos,
  };
};
