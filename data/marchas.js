/* SS Ciudad Real · Casete de Hoy: una marcha cada día.
   Cada fecha lleva un vídeo de YouTube principal (yt) y otro de reserva (alt)
   por si el primero se borra o no deja insertarse.
   fy / fa: el vídeo principal / el de reserva es una foto fija con la música (no se
   estira a toda la pantalla: va centrada y fundida con el fondo). Se midió comparando
   tres fotogramas de YouTube: si apenas cambian, es una foto.
   am / sp: la misma grabación en Apple Music y Spotify (id de canción). Si falta,
   el casete enlaza a una búsqueda en esa app en vez de a otra banda.
   Vídeos de canales de las propias bandas, de sus discos (canales «Topic»)
   o de canales cofrades profesionales (Desde Triana, Bajo Palio Caridad,
   El Compás de la Mancha…). */
const MARCHAS = {
  '2026-12-03': { t: 'Paz y Victoria', b: 'AM Ntra. Sra. de la Encarnación', yt: 'SA2p82_cpN8', alt: 'FNYnDe7V-58', am: '1723217963', sp: '7I2gLlLbry0A2d5vh1Situ', fa: 1 },
  '2026-12-04': { t: 'Orando en Montesión', b: 'AM Jesús de la Redención', yt: 'Fm4cfSfUUJE', alt: 'Y2OpPB3C6X0', sp: '3WIqNkW31F1b0X7itKsmpq', fy: 1, fa: 1 },
  '2026-12-05': { t: 'Al costalero del Soberano', b: 'AM Virgen de los Reyes', yt: 'agmMMa5MXJQ', alt: 'u3kqTk1Jzw0', am: '1652948865', sp: '58Gj41y30wcgdKSlKigZh5' },
  '2026-12-06': { t: '¡Venga de frente!', b: 'AM Virgen de los Reyes', yt: 'okI_qgus7Vo', alt: '7SS67kRIKl8', am: '1605789819', sp: '2IQnIEHWl2LhpxUufDQfFh', fy: 1 },
  '2026-12-07': { t: 'Soleá, dame la mano', c: 'Manuel Font de Anta', b: 'BM Maestro Tejera', yt: 'jEE4iPYJBDk', alt: 'zmTiehP9AvI', am: '1598584031', sp: '4fnn6yct9XCQ6Mq4yLyx01', fy: 1 },
  '2026-12-08': { t: 'Virgen del Valle', c: 'Vicente Gómez-Zarzuela', b: 'BM Santa Ana de Dos Hermanas', yt: 'cZo5oBuFEpg', alt: 'uXbSO6zxcD8', am: '1222048070', sp: '1ubxUISyCNXSNaJs8HS3fq', fy: 1 },
  '2026-12-09': { t: 'Maravillas de María', b: 'BCT Cristo de la Elevación', yt: 'nDIQX-zf09A', alt: 'Pff1a3LmeXE', am: '1804168338', sp: '5yyYZ6sVXRXz4ev7hZp6dR', fy: 1, fa: 1 },
  '2026-12-10': { t: 'El embrujo de Triana', b: 'BCT Tres Caídas de Triana', yt: 'zWt7UbA9fIQ', alt: 'T8dlfFYmxBM', am: '1721307839', sp: '2dLzoruCm5H908erIf89Og', fy: 1 },
  '2026-12-11': { t: 'Callejuela de la O', c: 'Paco Lola', b: 'BM Coria del Río', yt: 'gbDysTdj8p4', alt: '9RCgTBF0-rY', am: '1358569054', sp: '1oCukPHUSL2VccNO4gPq40', fy: 1 },
  '2026-12-12': { t: 'Devoción', b: 'BCT Rosario de Cádiz', yt: 'Z8ySg-VQnQg', alt: 'a17vkJ5iYI4', am: '1437838809', sp: '21nd69emmiB04EKiLmKjaW', fy: 1 },
  '2026-12-13': { t: 'Contigo', b: 'AM Virgen de los Reyes', yt: '8-xMktfNA-s', alt: 'DBArYRKYOd8', am: '1733871589', sp: '1iM51Q3nWLiY71bOw1cpPj' },
  '2026-12-14': { t: 'Valle de Sevilla', c: 'José de la Vega', b: 'La Oliva de Salteras', yt: '1OiQhyG8EeU', alt: 'p-l5fBIQipY', am: '1753182379', sp: '2of3Fikd3mgDRpRrcZHGfj', fy: 1, fa: 1 },
  '2026-12-15': { t: 'La Esperanza de Triana', c: 'Manuel López Farfán', b: 'Banda Municipal de Sevilla', yt: '9BczGsm2_Xo', alt: 'wa6aCpl4HdI', am: '595380081', sp: '6gIZbQXheeVXgC8caWQtSH', fy: 1, fa: 1 },
  '2026-12-16': { t: 'Esperanza cordobesa', c: 'Rafael Ramírez Caballero', b: 'BM La Esperanza de Córdoba', yt: '8kbFLemoHNs', alt: 'Haop35jOLns', am: '1505308400', sp: '7CSm9bpgx8ZGSiU0ieqlfr', fy: 1, fa: 1 },
  '2026-12-17': { t: 'El refugio de una madre', b: 'BCT Presentación al Pueblo', yt: 'dulCqM5Ar9o', alt: 'Q2kTfWrjqc8', am: '1656390124', sp: '39YxRxPRV7ieg0B3iELxNn', fy: 1, fa: 1 },
  '2026-12-18': { t: 'Esperanza Macarena', c: 'Pedro Morales', b: 'BM El Carmen de Salteras', yt: 'kfwAMANUhr0', alt: 'v_mlQOb-g34', am: '1618116158', sp: '761DGMOgAjxOowwj5MbHQB', fy: 1, fa: 1 },
  '2026-12-19': { t: 'Rocío', c: 'Manuel Ruiz Vidriet', b: 'BM Cruz Roja', yt: 'r7PC5utxqOA', alt: 'y2scq2MRbR8', am: '1822734799', sp: '6dGZEkbW1yeZNevyZEIiMX', fy: 1 },
  '2026-12-20': { t: 'A ti, Manué', c: 'Juan José Puntas', b: 'BM Maestro Tejera', yt: 'tJe8dfjpB7Y', alt: 'EkgE7m3rBgs', am: '1598583708', sp: '3yMKup0ztK4bB0E2ZUPbtw', fy: 1 },
  '2026-12-21': { t: 'Macarena', c: 'Abel Moreno', b: 'BM Las Cigarreras', yt: 'tq6tLKXwtak', alt: 'y_XSM2Ls33g', sp: '00agQzmTFjA7fTLGoM8bVZ', fa: 1 },
  '2026-12-22': { t: 'Charitas', b: 'AM Santo Tomás de Villanueva', yt: 'y7bHn_4VJiE', alt: 'ZCfgdv7NFdo', am: '1851580821', sp: '1u117k4pydaPO0NnEVxDA8', fy: 1, fa: 1 },
  '2026-12-23': { t: 'La Estrella Sublime', c: 'Manuel López Farfán', b: 'Música de la División Guzmán el Bueno', yt: 'jjet5bIHaHI', alt: 't-vHBVPak9c', am: '1419893819', sp: '39fyrzkGNDR5Vc3BW59apB', fy: 1 },
  '2026-12-24': { t: 'Pasan los campanilleros', c: 'Manuel López Farfán', b: 'BM Cruz Roja', yt: 'bGGgVez0p94', alt: 'xBxach9QqvA', am: '1204254445', sp: '062N8EvEJyDuMc8enZCoqX', fy: 1 },
  '2026-12-25': { t: 'Vida y Alegría', b: 'AM Virgen de los Reyes', yt: 'KJ8WgC88snA', alt: 'ZYTROkwBCwU', am: '1798392650', sp: '5A00yibpGDaUVcR1PXq9lz', fy: 1 },
  '2026-12-26': { t: 'Procesión de Semana Santa en Sevilla', c: 'Pascual Marquina', b: 'Música de la División Guzmán el Bueno', yt: 'XSPvs_w5JDs', alt: '4yHxRP8PVXI', am: '1692520795', fy: 1, fa: 1 },
  '2026-12-27': { t: 'Yo soy la luz del mundo', b: 'BCT Las Cigarreras', yt: 'TORAqn5tIgI', alt: 'qwdShenK86E', am: '1886027881', sp: '7vMn49lQhxx3RRO4b0FSgz', fy: 1 },
  '2026-12-28': { t: 'Amor eterno', b: 'BCT Cristo de la Elevación', yt: '61sCHANOVQQ', alt: 'CellIXDr1Zo', am: '1798830093', sp: '7trCY6t3hCdSeLY9txXnHD', fy: 1, fa: 1 },
  '2026-12-29': { t: 'El comienzo de tu Victoria', b: 'BCT Cristo de la Elevación', yt: 'B0z8nI-8AC4', alt: 'MFcUbF0MxXM', am: '1873383083', sp: '6TvSQ7dtIom71ENiTH1hsw', fy: 1 },
  '2026-12-30': { t: 'Sanctae Crucis', b: 'BCT Las Cigarreras', yt: 'fI4Ws9HHSr4', alt: 'u0EMiRoGd1A', am: '1886027882', sp: '3PPC0sv2t9t8eXdhCgMB5t', fy: 1 },
  '2026-12-31': { t: 'Amarguras', c: 'Manuel Font de Anta', b: 'BM Cruz Roja', yt: 'cMh4iAN9rdc', alt: 'IM8z0c6nScc', am: '1203767284', sp: '6dvAU0p8K3Z1puW90Xkjmq', fa: 1 },
};
