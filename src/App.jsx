import React, { useState, useEffect } from 'react';
import { db } from './firebase';
import {
  collection,
  addDoc,
  onSnapshot,
  deleteDoc,
  doc,
  updateDoc,
  query,
  orderBy,
} from 'firebase/firestore';
import {
  ShoppingCart,
  Search,
  Plus,
  Trash2,
  CheckCircle2,
  Circle,
  Lock,
  Sparkles,
  Store,
} from 'lucide-react';

// Cambia este PIN por el número de 4 cifras que queráis usar vosotros dos
const PIN_SECRETO = '1234';

const PASILLOS = [
  'Droguería',
  'Galletas',
  'Pan',
  'Chocolate y café',
  'Perfumería',
  'Leches y yogures',
  'Pizzas',
  'Cerveza y refrescos',
  'Lácteos',
  'Fiambre y patatillas',
  'Carne y pasta',
  'Congelados',
  'Fruta y verdura',
  'Otros',
];

function detectarPasillo(nombre = '') {
  const texto = nombre.toLowerCase();

  if (/lejía|detergente|suavizante|lavavajillas|papel higiénico|servilleta|bolsa basura|fregasuelos|limpia|estropajo|bayeta|ambientador|insecticida|papel cocina/.test(texto))
    return 'Droguería';
  if (/galleta|barquillo|napolitana|palmera|rosquilla|magdalena|sobao|bizcocho|cereal|avena|muesli|copos/.test(texto))
    return 'Galletas';
  if (/^pan\b|pan de molde|barra|baguette|picos|regañás|tostada|biscote|pulguita|chapata|bollo/.test(texto))
    return 'Pan';
  if (/chocolate|café|cacao|cola cao|nesquik|bombón|crema cacao|nocilla|infusión|té\b/.test(texto))
    return 'Chocolate y café';
  if (/champú|gel\b|pasta de dientes|cepillo dientes|desodorante|crema|jabón|pañal|compresa|tampón|colonia|perfume|maquinilla|cuchilla|toallita/.test(texto))
    return 'Perfumería';
  if (/leche|yogur|kéfir|actimel|batido|bebida de avena|bebida de soja|bebida de almendra|natillas|flan|arroz con leche|cuajada/.test(texto))
    return 'Leches y yogures';
  if (/pizza|masa pizza|focaccia/.test(texto))
    return 'Pizzas';
  if (/cerveza|refresco|cola|fanta|naranja|limón|tónica|gaseosa|aquarius|nestea|agua|zumo|vino|sidra|tinto de verano/.test(texto))
    return 'Cerveza y refrescos';
  if (/queso|mantequilla|margarina|nata|requesón|mascarpone|mozzarella|cheddar|rallado/.test(texto))
    return 'Lácteos';
  if (/jamón|pavo|mortadela|chorizo|salchichón|fuet|lomo embuchado|patatas fritas|patatillas|nachos|snacks|frutos secos|cacahuete|pipas|aceituna|palomitas/.test(texto))
    return 'Fiambre y patatillas';
  if (/carne|pollo|cerdo|ternera|solomillo|filete|hamburguesa|albóndiga|salchicha|picada|pasta|macarrón|espagueti|tallarín|fideo|lasaña|canelón|arroz|tomate frito|aceite/.test(texto))
    return 'Carne y pasta';
  if (/congelad|helado|hielo|croqueta|empanadilla|nugget|pescado congelado|verdura congelada|patatas congeladas|san jacobo/.test(texto))
    return 'Congelados';
  if (/fruta|verdura|ensalada|plátano|manzana|tomate|patata|cebolla|ajo|lechuga|zanahoria|aguacate|naranja|mandarina|fresa|uva|pera|melón|sandía|calabacín|pimiento|pepino|brócoli/.test(texto))
    return 'Fruta y verdura';

  return 'Otros';
}

export default function App() {
  const [autorizado, setAutorizado] = useState(
    () => localStorage.getItem('lista_pin_ok') === 'true'
  );
  const [pinInput, setPinInput] = useState('');
  const [errorPin, setErrorPin] = useState(false);

  const [items, setItems] = useState([]);
  const [busqueda, setBusqueda] = useState('');
  const [resultadosMercadona, setResultadosMercadona] = useState([]);
  const [buscando, setBuscando] = useState(false);
  const [pasilloManual, setPasilloManual] = useState('Droguería');
  const [modoCompra, setModoCompra] = useState(false);

  // Sincronización en tiempo real con Firebase
  useEffect(() => {
    if (!autorizado) return;
    const q = query(collection(db, 'lista_compra'), orderBy('creado', 'desc'));
    const unsub = onSnapshot(q, (snapshot) => {
      const datos = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
      setItems(datos);
    });
    return () => unsub();
  }, [autorizado]);

  // Buscador completo en catálogo de Mercadona
  useEffect(() => {
    if (!busqueda || busqueda.trim().length < 2) {
      setResultadosMercadona([]);
      return;
    }

    const timer = setTimeout(async () => {
      setBuscando(true);
      try {
        const res = await fetch(
          `/api/mercadona?q=${encodeURIComponent(busqueda.trim())}`
        );
        if (res.ok) {
          const data = await res.json();
          const lista = (data.results || []).map((p) => ({
            idMercadona: p.id,
            nombre: p.name || p.display_name || '',
            precio: p.price ? parseFloat(p.price) : 0,
            formato: p.format || p.packaging || '',
            imagen: p.image || p.thumbnail || '',
            pasillo: detectarPasillo(p.name || p.display_name || ''),
          }));
          setResultadosMercadona(lista);
        }
      } catch (err) {
        setResultadosMercadona([]);
      } finally {
        setBuscando(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [busqueda]);

  const comprobarPin = (e) => {
    e.preventDefault();
    if (pinInput === PIN_SECRETO) {
      localStorage.setItem('lista_pin_ok', 'true');
      setAutorizado(true);
      setErrorPin(false);
    } else {
      setErrorPin(true);
    }
  };

  const anadirProducto = async (prod) => {
    await addDoc(collection(db, 'lista_compra'), {
      nombre: prod.nombre,
      precio: prod.precio || 0,
      formato: prod.formato || '',
      imagen: prod.imagen || '',
      pasillo: prod.pasillo || pasilloManual,
      comprado: false,
      creado: Date.now(),
    });
    setBusqueda('');
    setResultadosMercadona([]);
  };

  const toggleComprado = async (item) => {
    await updateDoc(doc(db, 'lista_compra', item.id), {
      comprado: !item.comprado,
    });
  };

  const borrarItem = async (id) => {
    await deleteDoc(doc(db, 'lista_compra', id));
  };

  const vaciarComprados = async () => {
    const comprados = items.filter((i) => i.comprado);
    for (const item of comprados) {
      await deleteDoc(doc(db, 'lista_compra', item.id));
    }
  };

  // Pantalla de bloqueo por PIN
  if (!autorizado) {
    return (
      <div style={estilos.contenedorPin}>
        <div style={estilos.tarjetaPin}>
          <div style={estilos.iconoLock}>
            <Lock size={32} color="#009e49" />
          </div>
          <h2 style={{ margin: '12px 0 6px', fontSize: 22 }}>Lista Compartida</h2>
          <p style={{ color: '#64748b', fontSize: 14, marginBottom: 20 }}>
            Introduce vuestro PIN familiar para acceder (se quedará guardado en este iPhone)
          </p>
          <form onSubmit={comprobarPin}>
            <input
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="••••"
              style={estilos.inputPin}
            />
            {errorPin && (
              <p style={{ color: '#ef4444', fontSize: 13, marginTop: 8 }}>
                PIN incorrecto. Inténtalo de nuevo.
              </p>
            )}
            <button type="submit" style={estilos.botonPrincipal}>
              Entrar a la lista
            </button>
          </form>
        </div>
      </div>
    );
  }

  const pendientes = items.filter((i) => !i.comprado);
  const enCarro = items.filter((i) => i.comprado);
  const totalEstimado = items.reduce((acc, i) => acc + (i.precio || 0), 0);
  const totalPendiente = pendientes.reduce((acc, i) => acc + (i.precio || 0), 0);

  return (
    <div style={estilos.app}>
      {/* Cabecera */}
      <header style={estilos.header}>
        <div>
          <h1 style={{ margin: 0, fontSize: 20, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Store size={22} /> Lista Mercadona
          </h1>
          <span style={{ fontSize: 12, opacity: 0.9 }}>
            Faltan {pendientes.length} · Est. {totalPendiente.toFixed(2)} € (Total: {totalEstimado.toFixed(2)} €)
          </span>
        </div>

        <button
          onClick={() => setModoCompra(!modoCompra)}
          style={{
            ...estilos.botonModo,
            backgroundColor: modoCompra ? '#facc15' : 'rgba(255,255,255,0.2)',
            color: modoCompra ? '#0f172a' : '#ffffff',
          }}
        >
          <ShoppingCart size={18} />
          {modoCompra ? 'Comprando' : 'Ir a comprar'}
        </button>
      </header>

      {/* Buscador */}
      {!modoCompra && (
        <div style={estilos.cajaBusqueda}>
          <div style={estilos.barraInput}>
            <Search size={18} color="#64748b" />
            <input
              type="text"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar producto en Mercadona (ej. avena, leche)..."
              style={estilos.inputBusqueda}
            />
          </div>

          {busqueda.trim().length > 0 && (
            <div style={estilos.desplegable}>
              {buscando && (
                <div style={{ padding: 12, fontSize: 13, color: '#64748b' }}>
                  Buscando en todo el catálogo de Mercadona...
                </div>
              )}

              <div style={estilos.listaResultadosScroll}>
                {resultadosMercadona.map((prod) => (
                  <div
                    key={prod.idMercadona}
                    onClick={() => anadirProducto(prod)}
                    style={estilos.itemResultado}
                  >
                    {prod.imagen ? (
                      <img src={prod.imagen} alt="" style={estilos.miniatura} />
                    ) : (
                      <div style={estilos.miniaturaVacia}>🛒</div>
                    )}
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 600, fontSize: 14 }}>{prod.nombre}</div>
                      <div style={{ fontSize: 12, color: '#64748b' }}>
                        {prod.pasillo} {prod.formato ? `· ${prod.formato}` : ''}
                      </div>
                    </div>
                    <div style={{ fontWeight: 700, color: '#009e49', fontSize: 14 }}>
                      {prod.precio > 0 ? `${prod.precio.toFixed(2)} €` : '+'}
                    </div>
                  </div>
                ))}
              </div>

              {/* Opción para añadir manualmente eligiendo pasillo */}
              <div style={estilos.anadirManual}>
                <select
                  value={pasilloManual}
                  onChange={(e) => setPasilloManual(e.target.value)}
                  style={estilos.selectPasillo}
                >
                  {PASILLOS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
                <button
                  onClick={() =>
                    anadirProducto({
                      nombre: busqueda.trim(),
                      precio: 0,
                      pasillo: pasilloManual,
                    })
                  }
                  style={estilos.botonAnadirManual}
                >
                  <Plus size={16} /> Añadir "{busqueda.trim()}"
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Lista organizada por pasillos */}
      <main style={{ padding: '12px 16px 80px' }}>
        {pendientes.length === 0 && enCarro.length === 0 && (
          <div style={{ textAlign: 'center', padding: '50px 20px', color: '#94a3b8' }}>
            <Sparkles size={36} style={{ marginBottom: 8 }} />
            <p>La lista está vacía. Añade lo que se vaya gastando en casa.</p>
          </div>
        )}

        {PASILLOS.map((pasillo) => {
          const delPasillo = pendientes.filter((i) => i.pasillo === pasillo);
          if (delPasillo.length === 0) return null;

          return (
            <section key={pasillo} style={{ marginBottom: 20 }}>
              <h3 style={estilos.tituloPasillo}>
                {pasillo} ({delPasillo.length})
              </h3>
              {delPasillo.map((item) => (
                <div
                  key={item.id}
                  onClick={() => toggleComprado(item)}
                  style={{
                    ...estilos.tarjetaProducto,
                    padding: modoCompra ? '16px 14px' : '10px 12px',
                  }}
                >
                  <Circle size={modoCompra ? 26 : 22} color="#009e49" />
                  {item.imagen && (
                    <img src={item.imagen} alt="" style={estilos.miniatura} />
                  )}
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 600, fontSize: modoCompra ? 16 : 15 }}>
                      {item.nombre}
                    </div>
                    {item.precio > 0 && (
                      <div style={{ fontSize: 12, color: '#64748b' }}>
                        {item.precio.toFixed(2)} €
                      </div>
                    )}
                  </div>
                  {!modoCompra && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        borrarItem(item.id);
                      }}
                      style={estilos.botonBorrar}
                    >
                      <Trash2 size={18} color="#94a3b8" />
                    </button>
                  )}
                </div>
              ))}
            </section>
          );
        })}

        {/* Sección: Ya en el carro */}
        {enCarro.length > 0 && (
          <section style={{ marginTop: 28, borderTop: '1px solid #e2e8f0', paddingTop: 16 }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 10,
              }}
            >
              <span style={{ fontWeight: 700, color: '#64748b', fontSize: 14 }}>
                En el carro ({enCarro.length})
              </span>
              <button onClick={vaciarComprados} style={estilos.botonVaciar}>
                Vaciar comprados
              </button>
            </div>

            {enCarro.map((item) => (
              <div
                key={item.id}
                onClick={() => toggleComprado(item)}
                style={{ ...estilos.tarjetaProducto, opacity: 0.55 }}
              >
                <CheckCircle2 size={22} color="#009e49" />
                <div style={{ flex: 1, textDecoration: 'line-through', fontSize: 14 }}>
                  {item.nombre}
                </div>
                {item.precio > 0 && (
                  <span style={{ fontSize: 12, color: '#64748b' }}>
                    {item.precio.toFixed(2)} €
                  </span>
                )}
              </div>
            ))}
          </section>
        )}
      </main>
    </div>
  );
}

const estilos = {
  app: {
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    backgroundColor: '#f8fafc',
    minHeight: '100vh',
    maxWidth: 520,
    margin: '0 auto',
    color: '#0f172a',
  },
  header: {
    backgroundColor: '#009e49',
    color: '#ffffff',
    padding: '16px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    position: 'sticky',
    top: 0,
    zIndex: 10,
  },
  botonModo: {
    border: 'none',
    borderRadius: 20,
    padding: '8px 14px',
    fontWeight: 700,
    fontSize: 13,
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    cursor: 'pointer',
  },
  cajaBusqueda: {
    padding: '12px 16px',
    backgroundColor: '#ffffff',
    borderBottom: '1px solid #e2e8f0',
    position: 'relative',
  },
  barraInput: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#f1f5f9',
    borderRadius: 12,
    padding: '10px 12px',
  },
  inputBusqueda: {
    border: 'none',
    background: 'transparent',
    outline: 'none',
    width: '100%',
    fontSize: 16,
  },
  desplegable: {
    marginTop: 8,
    backgroundColor: '#ffffff',
    borderRadius: 12,
    border: '1px solid #e2e8f0',
    overflow: 'hidden',
  },
  listaResultadosScroll: {
    maxHeight: 340,
    overflowY: 'auto',
  },
  itemResultado: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: '10px 12px',
    borderBottom: '1px solid #f1f5f9',
    cursor: 'pointer',
  },
  miniatura: {
    width: 40,
    height: 40,
    objectFit: 'contain',
    borderRadius: 6,
    backgroundColor: '#fff',
  },
  miniaturaVacia: {
    width: 40,
    height: 40,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f1f5f9',
    borderRadius: 6,
  },
  anadirManual: {
    display: 'flex',
    gap: 8,
    padding: 10,
    backgroundColor: '#f8fafc',
  },
  selectPasillo: {
    padding: '8px',
    borderRadius: 8,
    border: '1px solid #cbd5e1',
    fontSize: 13,
  },
  botonAnadirManual: {
    flex: 1,
    backgroundColor: '#009e49',
    color: '#fff',
    border: 'none',
    borderRadius: 8,
    padding: '8px 12px',
    fontWeight: 600,
    fontSize: 13,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    cursor: 'pointer',
  },
  tituloPasillo: {
    fontSize: 13,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    color: '#009e49',
    marginBottom: 8,
  },
  tarjetaProducto: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    marginBottom: 8,
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    boxShadow: '0 1px 2px rgba(0,0,0,0.04)',
    cursor: 'pointer',
  },
  botonBorrar: {
    background: 'transparent',
    border: 'none',
    padding: 4,
    cursor: 'pointer',
  },
  botonVaciar: {
    backgroundColor: '#fee2e2',
    color: '#dc2626',
    border: 'none',
    borderRadius: 8,
    padding: '6px 10px',
    fontSize: 12,
    fontWeight: 600,
    cursor: 'pointer',
  },
  contenedorPin: {
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f1f5f9',
    padding: 20,
    fontFamily: '-apple-system, sans-serif',
  },
  tarjetaPin: {
    backgroundColor: '#ffffff',
    padding: 28,
    borderRadius: 20,
    maxWidth: 340,
    width: '100%',
    textAlign: 'center',
    boxShadow: '0 10px 25px rgba(0,0,0,0.06)',
  },
  iconoLock: {
    width: 60,
    height: 60,
    borderRadius: '50%',
    backgroundColor: '#dcfce7',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    margin: '0 auto',
  },
  inputPin: {
    width: '100%',
    fontSize: 24,
    textAlign: 'center',
    letterSpacing: 8,
    padding: '12px',
    borderRadius: 12,
    border: '1px solid #cbd5e1',
    boxSizing: 'border-box',
    marginBottom: 14,
  },
  botonPrincipal: {
    width: '100%',
    backgroundColor: '#009e49',
    color: '#ffffff',
    border: 'none',
    borderRadius: 12,
    padding: '14px',
    fontSize: 16,
    fontWeight: 700,
    cursor: 'pointer',
  },
};
