export interface DynamicFieldDef {
  key: string;
  label: string;
  type: 'text' | 'select' | 'checkbox';
  placeholder?: string;
  options?: string[];
  defaultValue?: string | boolean;
}

export interface CategoryProfile {
  id: string;
  title: string;
  icon: string;
  brandLabel: string;
  sizeLabel: string;
  sizes: string[];
  brands: string[];
  hasIsbnLookup?: boolean;
  fields: DynamicFieldDef[];
}

export function resolveCategoryProfile(slug: string, dbBrandNames: string[] = []): CategoryProfile {
  const s = (slug || '').toLowerCase();

  // 1. LIBROS (con autocompletado ISBN)
  if (s.startsWith('entretenimiento-libros')) {
    return {
      id: 'books',
      title: 'Detalles del libro (autocompletado por ISBN)',
      icon: 'menu_book',
      brandLabel: 'Editorial',
      sizeLabel: 'Formato',
      sizes: ['Única'],
      brands: [
        'Planeta', 'Penguin Random House', 'Anagrama', 'Alfaguara',
        'Salamandra', 'Norma Editorial', 'Ivrea', 'Espasa', 'Tusquets', 'Panini', 'RBA',
      ],
      hasIsbnLookup: true,
      fields: [
        { key: 'bookAuthor', label: 'Autor / Autora', type: 'text', placeholder: 'Ej: Carlos Ruiz Zafón' },
        { key: 'bookPublisher', label: 'Editorial', type: 'text', placeholder: 'Ej: Planeta' },
        { key: 'bookLanguage', label: 'Idioma', type: 'select', options: ['Español', 'Inglés', 'Catalán', 'Francés', 'Otro'], defaultValue: 'Español' },
        { key: 'bookBinding', label: 'Encuadernación', type: 'select', options: ['Tapa blanda', 'Tapa dura', 'Bolsillo'], defaultValue: 'Tapa blanda' },
      ],
    };
  }

  // 2. TELÉFONOS MÓVILES Y COMUNICACIÓN
  if (s.startsWith('electronica-telefonos-moviles')) {
    return {
      id: 'electronics_phones',
      title: 'Especificaciones del dispositivo móvil',
      icon: 'smartphone',
      brandLabel: 'Marca tecnológica',
      sizeLabel: 'Formato',
      sizes: ['Única'],
      brands: ['Apple', 'Samsung', 'Xiaomi', 'Google', 'OnePlus', 'OPPO', 'Realme', 'Huawei', 'Motorola', 'Garmin', 'Amazfit'],
      fields: [
        { key: 'deviceModel', label: 'Modelo', type: 'text', placeholder: 'Ej: iPhone 15 Pro, Galaxy S24...' },
        { key: 'deviceStorage', label: 'Almacenamiento / Memoria', type: 'select', options: ['32 GB', '64 GB', '128 GB', '256 GB', '512 GB', '1 TB', 'No aplica'] },
        { key: 'deviceRam', label: 'Memoria RAM', type: 'select', options: ['4 GB', '6 GB', '8 GB', '12 GB', '16 GB', 'No aplica'] },
        { key: 'batteryHealth', label: 'Salud de batería', type: 'select', options: ['100% (Nuevo)', '90% - 99%', '80% - 89%', 'Menos del 80%', 'No aplica'] },
        { key: 'color', label: 'Color', type: 'text', placeholder: 'Ej: Titanio natural, Negro...' },
        { key: 'includesBox', label: 'Incluye caja y/o cargador original', type: 'checkbox', defaultValue: false },
      ],
    };
  }

  // 3. ORDENADORES Y ACCESORIOS
  if (s.startsWith('electronica-ordenadores')) {
    return {
      id: 'electronics_computers',
      title: 'Especificaciones del ordenador / accesorio',
      icon: 'laptop_mac',
      brandLabel: 'Marca tecnológica',
      sizeLabel: 'Formato',
      sizes: ['Única'],
      brands: ['Apple', 'Lenovo', 'HP', 'ASUS', 'Dell', 'Acer', 'MSI', 'Samsung', 'Logitech', 'Razer', 'Corsair', 'LG'],
      fields: [
        { key: 'deviceModel', label: 'Modelo', type: 'text', placeholder: 'Ej: MacBook Air M2, ThinkPad X1...' },
        { key: 'cpu', label: 'Procesador (CPU)', type: 'text', placeholder: 'Ej: Apple M2, Intel i7, Ryzen 7...' },
        { key: 'deviceStorage', label: 'Almacenamiento (SSD/HDD)', type: 'select', options: ['128 GB', '256 GB', '512 GB', '1 TB', '2 TB', 'No aplica'] },
        { key: 'deviceRam', label: 'Memoria RAM', type: 'select', options: ['4 GB', '8 GB', '16 GB', '32 GB', '64 GB', 'No aplica'] },
        { key: 'screenSize', label: 'Tamaño de pantalla', type: 'select', options: ['11" - 13"', '14"', '15" - 16"', '24" - 27"', '+27"', 'No aplica'] },
        { key: 'includesBox', label: 'Incluye caja y cargador original', type: 'checkbox', defaultValue: false },
      ],
    };
  }

  // 4. VIDEOJUEGOS Y CONSOLAS
  if (s.startsWith('electronica-videojuegos')) {
    return {
      id: 'electronics_gaming',
      title: 'Detalles de consola / videojuego',
      icon: 'sports_esports',
      brandLabel: 'Marca / Plataforma',
      sizeLabel: 'Formato',
      sizes: ['Única'],
      brands: ['Sony PlayStation', 'Nintendo', 'Microsoft Xbox', 'Valve', 'Meta', 'Sega', 'Razer', 'Logitech', '8BitDo'],
      fields: [
        { key: 'platform', label: 'Plataforma', type: 'select', options: ['PS5', 'PS4', 'Nintendo Switch', 'Xbox Series X/S', 'Xbox One', 'PC', 'Retro', 'VR'] },
        { key: 'deviceModel', label: 'Modelo / Edición', type: 'text', placeholder: 'Ej: Slim, OLED, Edición Coleccionista...' },
        { key: 'deviceStorage', label: 'Capacidad (si es consola)', type: 'select', options: ['64 GB', '256 GB', '512 GB', '1 TB', '2 TB', 'No aplica'] },
        { key: 'includesBox', label: 'Incluye caja, manual o mandos originales', type: 'checkbox', defaultValue: false },
      ],
    };
  }

  // 5. AUDIO, CÁMARAS Y OTROS DISPOSITIVOS ELECTRÓNICOS
  if (s.startsWith('electronica')) {
    return {
      id: 'electronics_other',
      title: 'Especificaciones de electrónica',
      icon: 'devices',
      brandLabel: 'Marca tecnológica',
      sizeLabel: 'Formato',
      sizes: ['Única'],
      brands: ['Sony', 'Apple', 'Bose', 'JBL', 'Sennheiser', 'Marshall', 'Canon', 'Nikon', 'Fujifilm', 'GoPro', 'Amazon Kindle', 'Dyson', 'Xiaomi'],
      fields: [
        { key: 'deviceModel', label: 'Modelo', type: 'text', placeholder: 'Ej: AirPods Pro 2, Canon EOS M50...' },
        { key: 'connectivity', label: 'Conectividad', type: 'select', options: ['Bluetooth', 'USB-C', 'Jack 3.5mm', 'Wi-Fi', 'Cable eléctrico', 'No aplica'] },
        { key: 'color', label: 'Color', type: 'text', placeholder: 'Ej: Negro, Plata, Blanco...' },
        { key: 'includesBox', label: 'Incluye caja y accesorios originales', type: 'checkbox', defaultValue: false },
      ],
    };
  }

  // 6. BELLEZA Y CUIDADO PERSONAL
  if (s.startsWith('mujer-belleza') || s.startsWith('hombre-cuidado-personal')) {
    return {
      id: 'beauty',
      title: 'Detalles de belleza y cuidado personal',
      icon: 'spa',
      brandLabel: 'Marca de belleza',
      sizeLabel: 'Formato',
      sizes: ['Mini / Viaje', 'Estándar', 'Grande', 'Única'],
      brands: ['Dior', 'Chanel', 'MAC', 'Sephora', 'NARS', 'YSL Beauty', "L'Oréal", 'Rituals', 'Kiko Milano', 'The Ordinary', 'La Roche-Posay', 'Paco Rabanne', 'Carolina Herrera'],
      fields: [
        { key: 'volume', label: 'Volumen / Contenido', type: 'text', placeholder: 'Ej: 50 ml, 100 ml, 30 g...' },
        { key: 'skinOrHairType', label: 'Tipo de piel / cabello / aroma', type: 'text', placeholder: 'Ej: Todo tipo de piel, Amaderado...' },
        { key: 'sealed', label: 'Artículo nuevo y precintado sin abrir', type: 'checkbox', defaultValue: true },
      ],
    };
  }

  // 7. CALZADO (Mujer, Hombre o Infantil)
  if (s.includes('calzado')) {
    const isKids = s.startsWith('ninos-y-bebes');
    return {
      id: 'footwear',
      title: 'Detalles del calzado',
      icon: 'steps',
      brandLabel: 'Marca de calzado',
      sizeLabel: 'Talla (EU)',
      sizes: isKids
        ? ['18', '20', '22', '24', '26', '28', '30', '32', '34', '35']
        : ['35', '36', '37', '38', '39', '40', '41', '42', '43', '44', '45', '46'],
      brands: Array.from(new Set(['Nike', 'Adidas', 'New Balance', 'Vans', 'Converse', 'Dr. Martens', 'Timberland', 'Puma', 'Asics', 'Salomon', 'Zara', 'Bimba y Lola', ...dbBrandNames])),
      fields: [
        { key: 'color', label: 'Color', type: 'text', placeholder: 'Ej: Blanco, Negro, Beige...' },
        { key: 'material', label: 'Material exterior', type: 'select', options: ['Piel / Cuero', 'Ante', 'Tela / Lona', 'Sintético', 'Goma', 'Otro'] },
        { key: 'includesBox', label: 'Incluye caja original', type: 'checkbox', defaultValue: false },
      ],
    };
  }

  // 8. BOLSOS Y ACCESORIOS
  if (s.startsWith('mujer-bolsos') || s.startsWith('mujer-accesorios') || s.startsWith('hombre-accesorios')) {
    return {
      id: 'bags_accessories',
      title: 'Detalles de bolso / accesorio',
      icon: 'work',
      brandLabel: 'Marca',
      sizeLabel: 'Tamaño',
      sizes: ['Pequeño', 'Mediano', 'Grande', 'Única'],
      brands: Array.from(new Set(['Michael Kors', 'Coach', 'Tous', 'Bimba y Lola', 'Longchamp', 'Guess', 'Ray-Ban', 'Casio', 'Seiko', 'Fossil', 'Pandora', 'Swarovski', 'Eastpak', 'Herschel', ...dbBrandNames])),
      fields: [
        { key: 'color', label: 'Color', type: 'text', placeholder: 'Ej: Negro, Camel, Dorado...' },
        { key: 'material', label: 'Material', type: 'select', options: ['Piel / Cuero', 'Polipiel', 'Tela / Lona', 'Nylon', 'Acero inoxidable', 'Plata / Oro', 'Otro'] },
        { key: 'dimensions', label: 'Medidas aproximadas', type: 'text', placeholder: 'Ej: 30 x 22 x 10 cm' },
      ],
    };
  }

  // 9. NIÑOS Y BEBÉS (Ropa, Juguetes, Puericultura, Escolar)
  if (s.startsWith('ninos-y-bebes')) {
    const isClothing = s.includes('ropa-para');
    return {
      id: 'kids_baby',
      title: isClothing ? 'Detalles de moda infantil' : 'Detalles de puericultura / juguetes',
      icon: 'child_care',
      brandLabel: 'Marca infantil',
      sizeLabel: isClothing ? 'Talla / Edad' : 'Tamaño',
      sizes: isClothing
        ? ['0-3m', '3-6m', '6-12m', '12-24m', '2A', '4A', '6A', '8A', '10A', '12A', '14A']
        : ['Pequeño', 'Mediano', 'Grande', 'Única'],
      brands: ['Zara Kids', 'H&M Kids', 'Mayoral', 'Chicco', 'Bugaboo', 'Cybex', 'Stokke', 'Fisher-Price', 'Lego', 'Playmobil', 'Barbie', 'Hot Wheels', 'Totto', 'Eastpak'],
      fields: [
        { key: 'ageRange', label: 'Edad recomendada', type: 'select', options: ['0-6 meses', '6-12 meses', '1-2 años', '3-5 años', '6-8 años', '9-12 años', '+12 años'] },
        { key: 'color', label: 'Color', type: 'text', placeholder: 'Ej: Multicolor, Azul pastel...' },
        { key: 'material', label: 'Material', type: 'text', placeholder: 'Ej: Algodón orgánico, Madera, Plástico...' },
      ],
    };
  }

  // 10. HOGAR
  if (s.startsWith('hogar')) {
    return {
      id: 'home',
      title: 'Detalles para el hogar',
      icon: 'chair',
      brandLabel: 'Marca / Fabricante',
      sizeLabel: 'Tamaño',
      sizes: ['Pequeño', 'Mediano', 'Grande', 'Única'],
      brands: ['IKEA', 'Zara Home', 'Maisons du Monde', 'H&M Home', 'Leroy Merlin', 'Kave Home', 'Sklum', 'El Corte Inglés', 'Westwing', 'Tefal', 'Le Creuset', 'Sin marca'],
      fields: [
        { key: 'material', label: 'Material principal', type: 'select', options: ['Madera', 'Algodón / Lino', 'Cerámica', 'Vidrio', 'Metal', 'Plástico', 'Otro'] },
        { key: 'dimensions', label: 'Dimensiones', type: 'text', placeholder: 'Ej: 150 x 200 cm, 30 cm alto...' },
        { key: 'room', label: 'Estancia', type: 'select', options: ['Salón', 'Dormitorio', 'Cocina', 'Baño', 'Jardín / Terraza', 'Cualquiera'] },
        { key: 'color', label: 'Color', type: 'text', placeholder: 'Ej: Beige, Roble, Blanco...' },
      ],
    };
  }

  // 11. ENTRETENIMIENTO (Música, Vídeo, Juegos de mesa y puzles)
  if (s.startsWith('entretenimiento')) {
    return {
      id: 'entertainment',
      title: 'Detalles de entretenimiento',
      icon: 'casino',
      brandLabel: 'Editorial / Sello',
      sizeLabel: 'Formato',
      sizes: ['Única'],
      brands: ['Devir', 'Asmodee', 'Ravensburger', 'Hasbro', 'Mattel', 'Educa', 'Sony Music', 'Universal Music', 'Warner', 'Otra'],
      fields: [
        { key: 'format', label: 'Formato / Edición', type: 'text', placeholder: 'Ej: Vinilo LP, Blu-ray, Edición especial...' },
        { key: 'playersOrArtist', label: 'Artista / Nº de jugadores', type: 'text', placeholder: 'Ej: 2-4 jugadores o nombre del artista' },
        { key: 'language', label: 'Idioma', type: 'select', options: ['Español', 'Inglés', 'Multilingüe', 'No aplica'], defaultValue: 'Español' },
        { key: 'completeSet', label: 'Completo (todas las piezas / libreto incluidos)', type: 'checkbox', defaultValue: true },
      ],
    };
  }

  // 12. MASCOTAS
  if (s.startsWith('mascotas')) {
    return {
      id: 'pets',
      title: 'Detalles para mascotas',
      icon: 'pets',
      brandLabel: 'Marca de mascotas',
      sizeLabel: 'Talla mascota',
      sizes: ['XS / Mini', 'S / Pequeño', 'M / Mediano', 'L / Grande', 'XL', 'Única'],
      brands: ['Kiwoko', 'Tiendanimal', 'Trixie', 'Ferplast', 'Kong', 'Julius-K9', 'Rogz', 'Catit', 'Zee.Dog', 'Sin marca'],
      fields: [
        { key: 'petType', label: 'Tipo de mascota', type: 'select', options: ['Perro', 'Gato', 'Ave', 'Roedor', 'Pez / Reptil', 'Otro'] },
        { key: 'material', label: 'Material', type: 'text', placeholder: 'Ej: Nylon, Felpa, Plástico resistente...' },
        { key: 'color', label: 'Color', type: 'text', placeholder: 'Ej: Rojo, Gris...' },
        { key: 'sanitized', label: 'Higienizado o sin estrenar', type: 'checkbox', defaultValue: true },
      ],
    };
  }

  // 13. DEPORTE Y AIRE LIBRE
  if (s.startsWith('deporte-y-aire-libre')) {
    return {
      id: 'sports',
      title: 'Detalles de deporte y aire libre',
      icon: 'fitness_center',
      brandLabel: 'Marca deportiva',
      sizeLabel: 'Talla / Tamaño',
      sizes: ['XS', 'S', 'M', 'L', 'XL', 'Pequeño', 'Mediano', 'Grande', 'Única'],
      brands: ['Decathlon / Quechua', 'The North Face', 'Salomon', 'Columbia', 'Patagonia', 'Nike', 'Adidas', 'Under Armour', 'Babolat', 'Head', 'Garmin', 'Shimano', 'Orbea'],
      fields: [
        { key: 'sportDiscipline', label: 'Disciplina', type: 'select', options: ['Fitness y yoga', 'Ciclismo', 'Deportes de raqueta', 'Deportes acuáticos', 'Deportes de invierno', 'Acampada y senderismo'] },
        { key: 'level', label: 'Nivel', type: 'select', options: ['Iniciación', 'Intermedio', 'Avanzado', 'Todos los niveles'] },
        { key: 'color', label: 'Color', type: 'text', placeholder: 'Ej: Negro, Verde oliva...' },
      ],
    };
  }

  // 14. MODA / ROPA (Mujer, Hombre o por defecto)
  return {
    id: 'fashion',
    title: 'Detalles de la prenda',
    icon: 'checkroom',
    brandLabel: 'Marca',
    sizeLabel: 'Talla',
    sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'Única'],
    brands: Array.from(
      new Set([
        ...dbBrandNames,
        'Zara', 'Nike', 'Adidas', "Levi's", 'Mango', 'Pull&Bear', 'Bershka',
        'Stradivarius', 'Massimo Dutti', 'H&M', 'Uniqlo', 'Carhartt', 'The North Face',
        'Ralph Lauren', 'Tommy Hilfiger', 'Vintage',
      ])
    ),
    fields: [
      { key: 'color', label: 'Color', type: 'text', placeholder: 'Ej: Negro, Azul denim, Beige...' },
      { key: 'material', label: 'Material / Tejido', type: 'select', options: ['Algodón', 'Denim / Vaquero', 'Lana / Punto', 'Lino', 'Poliéster', 'Cuero / Piel', 'Seda / Satén', 'Otro'] },
      { key: 'season', label: 'Temporada', type: 'select', options: ['Todo el año', 'Primavera / Verano', 'Otoño / Invierno'] },
    ],
  };
}
