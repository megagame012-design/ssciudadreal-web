/* SS Ciudad Real · Casete de Hoy: una marcha cada día.
   Cada fecha lleva un vídeo de YouTube principal (yt) y otro de reserva (alt)
   por si el primero se borra o no deja insertarse.
   Vídeos de canales de las propias bandas, de sus discos (canales «Topic»)
   o de canales cofrades profesionales (Desde Triana, Bajo Palio Caridad,
   El Compás de la Mancha…). */
const MARCHAS = {
  '2026-12-03': { t: 'Paz y Victoria', b: 'AM Ntra. Sra. de la Encarnación', yt: 'SA2p82_cpN8', alt: 'FNYnDe7V-58' },
  '2026-12-04': { t: 'Orando en Montesión', b: 'AM Jesús de la Redención', yt: 'Fm4cfSfUUJE', alt: 'Y2OpPB3C6X0' },
  '2026-12-05': { t: 'Al costalero del Soberano', b: 'AM Virgen de los Reyes', yt: 'agmMMa5MXJQ', alt: 'u3kqTk1Jzw0' },
  '2026-12-06': { t: '¡Venga de frente!', b: 'AM Virgen de los Reyes', yt: 'okI_qgus7Vo', alt: '7SS67kRIKl8' },
  '2026-12-07': { t: 'Soleá, dame la mano', c: 'Manuel Font de Anta', b: 'BM Maestro Tejera', yt: 'jEE4iPYJBDk', alt: 'zmTiehP9AvI' },
  '2026-12-08': { t: 'Virgen del Valle', c: 'Vicente Gómez-Zarzuela', b: 'BM Santa Ana de Dos Hermanas', yt: 'cZo5oBuFEpg', alt: 'uXbSO6zxcD8' },
  '2026-12-09': { t: 'Maravillas de María', b: 'BCT Cristo de la Elevación', yt: 'nDIQX-zf09A', alt: 'Pff1a3LmeXE' },
  '2026-12-10': { t: 'El embrujo de Triana', b: 'BCT Tres Caídas de Triana', yt: 'zWt7UbA9fIQ', alt: 'T8dlfFYmxBM' },
  '2026-12-11': { t: 'Callejuela de la O', c: 'Paco Lola', b: 'BM Coria del Río', yt: 'gbDysTdj8p4', alt: '9RCgTBF0-rY' },
  '2026-12-12': { t: 'Devoción', b: 'BCT Rosario de Cádiz', yt: 'Z8ySg-VQnQg', alt: 'a17vkJ5iYI4' },
  '2026-12-13': { t: 'Contigo', b: 'AM Virgen de los Reyes', yt: '8-xMktfNA-s', alt: 'DBArYRKYOd8' },
  '2026-12-14': { t: 'Valle de Sevilla', c: 'José de la Vega', b: 'La Oliva de Salteras', yt: '1OiQhyG8EeU', alt: 'p-l5fBIQipY' },
  '2026-12-15': { t: 'La Esperanza de Triana', c: 'Manuel López Farfán', b: 'Banda Municipal de Sevilla', yt: '9BczGsm2_Xo', alt: 'wa6aCpl4HdI' },
  '2026-12-16': { t: 'Esperanza cordobesa', c: 'Rafael Ramírez Caballero', b: 'BM La Esperanza de Córdoba', yt: '8kbFLemoHNs', alt: 'Haop35jOLns' },
  '2026-12-17': { t: 'El refugio de una madre', b: 'BCT Presentación al Pueblo', yt: 'dulCqM5Ar9o', alt: 'Q2kTfWrjqc8' },
  '2026-12-18': { t: 'Esperanza Macarena', c: 'Pedro Morales', b: 'BM El Carmen de Salteras', yt: 'kfwAMANUhr0', alt: 'v_mlQOb-g34' },
  '2026-12-19': { t: 'Rocío', c: 'Manuel Ruiz Vidriet', b: 'BM Cruz Roja', yt: 'r7PC5utxqOA', alt: 'y2scq2MRbR8' },
  '2026-12-20': { t: 'A ti, Manué', c: 'Juan José Puntas', b: 'BM Maestro Tejera', yt: 'tJe8dfjpB7Y', alt: 'EkgE7m3rBgs' },
  '2026-12-21': { t: 'Macarena', c: 'Abel Moreno', b: 'BM Las Cigarreras', yt: 'tq6tLKXwtak', alt: 'y_XSM2Ls33g' },
  '2026-12-22': { t: 'Charitas', b: 'AM Santo Tomás de Villanueva', yt: 'y7bHn_4VJiE', alt: 'ZCfgdv7NFdo' },
  '2026-12-23': { t: 'La Estrella Sublime', c: 'Manuel López Farfán', b: 'Música de la División Guzmán el Bueno', yt: 'jjet5bIHaHI', alt: 't-vHBVPak9c' },
  '2026-12-24': { t: 'Pasan los campanilleros', c: 'Manuel López Farfán', b: 'BM Cruz Roja', yt: 'bGGgVez0p94', alt: 'xBxach9QqvA' },
  '2026-12-25': { t: 'Vida y Alegría', b: 'AM Virgen de los Reyes', yt: 'KJ8WgC88snA', alt: 'ZYTROkwBCwU' },
  '2026-12-26': { t: 'Procesión de Semana Santa en Sevilla', c: 'Pascual Marquina', b: 'Música de la División Guzmán el Bueno', yt: 'XSPvs_w5JDs', alt: '4yHxRP8PVXI' },
  '2026-12-27': { t: 'Yo soy la luz del mundo', b: 'BCT Las Cigarreras', yt: 'TORAqn5tIgI', alt: 'qwdShenK86E' },
  '2026-12-28': { t: 'Amor eterno', b: 'BCT Cristo de la Elevación', yt: '61sCHANOVQQ', alt: 'CellIXDr1Zo' },
  '2026-12-29': { t: 'El comienzo de tu Victoria', b: 'BCT Cristo de la Elevación', yt: 'B0z8nI-8AC4', alt: 'MFcUbF0MxXM' },
  '2026-12-30': { t: 'Sanctae Crucis', b: 'BCT Las Cigarreras', yt: 'fI4Ws9HHSr4', alt: 'u0EMiRoGd1A' },
  '2026-12-31': { t: 'Amarguras', c: 'Manuel Font de Anta', b: 'BM Cruz Roja', yt: 'cMh4iAN9rdc', alt: 'IM8z0c6nScc' },
};
