import AuthService from './AuthService';

class SeccionesMovilService {
  baseUrl = 'http://186.103.213.115:50940/rdt/labores';

  async request(path = '', options = {}) {
    const token = await AuthService.getToken();
    const response = await fetch(`${this.baseUrl}/secciones-movil${path}`, {
      headers: { 'Content-Type': 'application/json', 'x-token': token || '', ...(options.headers || {}) },
      ...options
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.message || 'No fue posible gestionar las secciones');
    return data;
  }

  get() { return this.request(); }
  save(seccion) { return this.request('', { method: 'POST', body: JSON.stringify(seccion) }); }
  remove(id_seccion) { return this.request('', { method: 'DELETE', body: JSON.stringify({ id_seccion }) }); }
}
export default new SeccionesMovilService();
