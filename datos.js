// Guarda en el aparato y sincroniza con Supabase. Gana el cambio más reciente.
const Datos = (() => {
  const CLAVE = 'pep-libros-v2';
  let cosas = {}, sucias = {}, usuario = null, ocupado = false, otra = false;
  try { const g = JSON.parse(localStorage.getItem(CLAVE)) || {}; cosas = g.cosas || {}; sucias = g.sucias || {}; usuario = g.usuario || null; } catch (e) {}
  const nube = window.CONFIG.url && window.CONFIG.clave
    ? window.supabase.createClient(window.CONFIG.url, window.CONFIG.clave) : null;
  const escuchas = [];
  function guardar() {
    try { localStorage.setItem(CLAVE, JSON.stringify({ cosas, sucias, usuario })); return true; }
    catch (e) { return false; }
  }
  function poner(id, data) {
    cosas[id] = { ...data, id, mod: Date.now() };
    sucias[id] = cosas[id].mod;
    const ok = guardar(); sincronizar(); return ok;
  }
  async function sincronizar() {
    if (!nube) return;
    if (ocupado) { otra = true; return; }
    ocupado = true;
    try {
      const { data: s } = await nube.auth.getSession();
      if (!s.session) return;
      let cambio = false;
      for (let desde = 0; ; desde += 500) {
        const { data, error } = await nube.from('cosas').select('id,data').order('id').range(desde, desde + 499);
        if (error) throw error;
        for (const f of data) {
          if (!cosas[f.id] || f.data.mod > cosas[f.id].mod) { cosas[f.id] = f.data; delete sucias[f.id]; cambio = true; }
        }
        if (data.length < 500) break;
      }
      const ids = Object.keys(sucias);
      if (ids.length) {
        const envio = ids.map(id => ({ user_id: s.session.user.id, id, data: cosas[id] }));
        const { error } = await nube.from('cosas').upsert(envio);
        if (error) throw error;
        for (const f of envio) if (sucias[f.id] === f.data.mod) delete sucias[f.id];
      }
      guardar();
      if (cambio) escuchas.forEach(f => f());
    } catch (e) { console.warn('sin sincronizar', e.message); }
    finally { ocupado = false; if (otra) { otra = false; sincronizar(); } }
  }
  return {
    nube, poner, sincronizar,
    alCambiar: f => escuchas.push(f),
    libros: () => Object.values(cosas).filter(c => c.id.startsWith('l_') && !c.borrado),
    libro: id => cosas[id] && !cosas[id].borrado ? cosas[id] : null,
    dia: f => cosas['d_' + f] && !cosas['d_' + f].borrado ? cosas['d_' + f] : null,
    pendientes: () => Object.keys(sucias).length,
    todo: () => Object.values(cosas),
    async sesion() {
      if (!nube) return true;
      const { data } = await nube.auth.getSession();
      if (!data.session) return false;
      const id = data.session.user.id;
      if (usuario && usuario !== id) { cosas = {}; sucias = {}; }
      usuario = id; guardar(); return true;
    },
    async entrar(email, password) {
      const { error } = await nube.auth.signInWithPassword({ email, password });
      return error;
    },
    async salir() {
      await sincronizar();
      if (Object.keys(sucias).length) return false;
      await nube.auth.signOut();
      cosas = {}; usuario = null; guardar(); return true;
    }
  };
})();
