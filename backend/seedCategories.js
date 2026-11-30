require('dotenv').config();
const { prisma } = require('./src/config/db');

const slugify = (text) =>
  text
    .toString()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const CATEGORY_TREE = [
  {
    name: 'Mujer',
    children: [
      {
        name: 'Ropa',
        children: [
          'Abrigos y cazadoras',
          'Jerséis y sudaderas',
          'Trajes y americanas',
          'Vestidos',
          'Faldas',
          'Tops y camisetas',
          'Vaqueros',
          'Pantalones y leggings',
          'Shorts y pantalones cortos',
          'Monos',
          'Ropa de baño',
          'Lencería y pijamas',
          'Ropa premamá',
          'Ropa deportiva',
          'Disfraces y ropa especial',
        ],
      },
      {
        name: 'Calzado',
        children: [
          'Botas y botines',
          'Tacones',
          'Zapatos planos',
          'Sandalias',
          'Zapatillas deportivas',
          'Zuecos y mulas',
          'Zapatillas de estar por casa',
        ],
      },
      {
        name: 'Bolsos',
        children: [
          'Bolsos de mano',
          'Bandoleras',
          'Mochilas',
          'Bolsos tote',
          'Carteras de mano y clutches',
          'Riñoneras',
          'Carteras y monederos',
          'Maletas y bolsas de viaje',
          'Neceseres',
        ],
      },
      {
        name: 'Accesorios',
        children: [
          'Joyería',
          'Relojes',
          'Cinturones',
          'Gafas de sol',
          'Pañuelos y bufandas',
          'Sombreros y gorras',
          'Guantes',
          'Accesorios para el pelo',
          'Paraguas',
          'Llaveros',
        ],
      },
      {
        name: 'Belleza',
        children: [
          'Maquillaje',
          'Perfumes',
          'Cuidado facial',
          'Cuidado corporal',
          'Cuidado del cabello',
          'Manicura y pedicura',
          'Accesorios de belleza',
        ],
      },
    ],
  },
  {
    name: 'Hombre',
    children: [
      {
        name: 'Ropa',
        children: [
          'Abrigos y cazadoras',
          'Jerséis y sudaderas',
          'Trajes y americanas',
          'Camisas',
          'Camisetas',
          'Vaqueros',
          'Pantalones',
          'Shorts',
          'Ropa deportiva',
          'Ropa de baño',
          'Ropa interior y calcetines',
          'Pijamas',
          'Disfraces',
        ],
      },
      {
        name: 'Calzado',
        children: [
          'Zapatillas deportivas',
          'Zapatos de vestir',
          'Botas',
          'Sandalias y chanclas',
          'Zapatillas de estar por casa',
        ],
      },
      {
        name: 'Accesorios',
        children: [
          'Bolsos y mochilas',
          'Carteras',
          'Cinturones',
          'Relojes',
          'Gafas de sol',
          'Gorras y sombreros',
          'Bufandas y pañuelos',
          'Corbatas y pajaritas',
          'Guantes',
          'Joyería masculina',
        ],
      },
      {
        name: 'Cuidado personal',
        children: [
          'Perfumes y colonias',
          'Cuidado facial y barba',
          'Cuidado corporal',
          'Cuidado del cabello',
        ],
      },
    ],
  },
  {
    name: 'Niños y Bebés',
    children: [
      {
        name: 'Ropa para niña',
        children: [
          'Abrigos y chaquetas',
          'Vestidos y faldas',
          'Conjuntos y camisetas',
          'Pantalones y vaqueros',
          'Calzado infantil',
          'Bebé niña (0-24 meses)',
        ],
      },
      {
        name: 'Ropa para niño',
        children: [
          'Abrigos y chaquetas',
          'Camisetas y jerséis',
          'Conjuntos',
          'Pantalones y vaqueros',
          'Calzado infantil',
          'Bebé niño (0-24 meses)',
        ],
      },
      {
        name: 'Juguetes y juegos',
        children: [
          'Muñecas y accesorios',
          'Figuras de acción',
          'Juegos de construcción',
          'Peluches',
          'Juguetes educativos',
          'Vehículos de juguete',
          'Juegos de exterior',
        ],
      },
      {
        name: 'Cuidado del bebé y puericultura',
        children: [
          'Carritos y sillas de paseo',
          'Sillas de coche',
          'Portabebés',
          'Mobiliario infantil y cunas',
          'Lactancia y alimentación',
          'Higiene y baño',
          'Seguridad infantil',
          'Monitores para bebés',
        ],
      },
      {
        name: 'Material escolar',
        children: ['Mochilas escolares', 'Estuches', 'Material de papelería'],
      },
    ],
  },
  {
    name: 'Hogar',
    children: [
      {
        name: 'Textiles',
        children: [
          'Ropa de cama',
          'Cojines y mantas',
          'Cortinas y estores',
          'Alfombras',
          'Toallas y textiles de baño',
          'Mantelería y textiles de cocina',
        ],
      },
      {
        name: 'Decoración',
        children: [
          'Cuadros y láminas',
          'Espejos',
          'Velas y portavelas',
          'Jarrones',
          'Marcos de fotos',
          'Relojes de pared',
          'Adornos y figuras',
          'Iluminación',
        ],
      },
      {
        name: 'Menaje y cocina',
        children: [
          'Vajilla',
          'Cristalería y tazas',
          'Cubertería',
          'Utensilios de cocina',
          'Ollas y sartenes',
          'Recipientes y almacenaje de alimentos',
          'Pequeños accesorios de café y té',
        ],
      },
      {
        name: 'Almacenaje y organización',
        children: ['Cajas y cestas', 'Perchas', 'Organizadores de armario'],
      },
      {
        name: 'Pequeño mobiliario y jardín',
        children: [
          'Mesas auxiliares',
          'Sillas y taburetes',
          'Estanterías',
          'Macetas y accesorios de jardinería',
        ],
      },
    ],
  },
  {
    name: 'Electrónica',
    children: [
      {
        name: 'Videojuegos y consolas',
        children: [
          'Consolas',
          'Videojuegos',
          'Mandos y accesorios',
          'Realidad virtual',
          'Retrogaming',
        ],
      },
      {
        name: 'Ordenadores y accesorios',
        children: [
          'Portátiles',
          'Tabletas',
          'Monitores',
          'Teclados y ratones',
          'Componentes y almacenamiento',
          'Fundas y soportes',
        ],
      },
      {
        name: 'Teléfonos móviles y comunicación',
        children: [
          'Smartphones',
          'Fundas y protectores',
          'Cargadores y cables',
          'Smartwatches y pulseras de actividad',
        ],
      },
      {
        name: 'Audio y sonido',
        children: [
          'Auriculares',
          'Altavoces portátiles',
          'Equipos de música y reproductores',
        ],
      },
      {
        name: 'Cámaras y fotografía',
        children: [
          'Cámaras digitales y analógicas',
          'Objetivos',
          'Trípodes',
          'Accesorios de fotografía',
        ],
      },
      {
        name: 'Otros dispositivos',
        children: [
          'Lectores de e-books',
          'Pequeños electrodomésticos',
          'Domótica y hogar inteligente',
        ],
      },
    ],
  },
  {
    name: 'Entretenimiento',
    children: [
      {
        name: 'Libros',
        children: [
          'Ficción y literatura',
          'No ficción',
          'Libros infantiles y juveniles',
          'Cómics y manga',
          'Libros de texto y estudio',
          'Revistas',
        ],
      },
      {
        name: 'Música y vídeo',
        children: ['Vinilos', 'CDs', 'Casetes', 'DVDs y Blu-ray'],
      },
      {
        name: 'Juegos de mesa y puzles',
        children: ['Juegos de mesa', 'Juegos de cartas', 'Puzles y rompecabezas'],
      },
    ],
  },
  {
    name: 'Mascotas',
    children: [
      {
        name: 'Perros',
        children: [
          'Ropa y abrigos',
          'Collares, arneses y correas',
          'Camas y mantas',
          'Juguetes',
          'Comederos y bebederos',
          'Transportines',
        ],
      },
      {
        name: 'Gatos',
        children: [
          'Rascadores',
          'Camas',
          'Juguetes',
          'Areneros y accesorios',
          'Transportines',
          'Collares',
        ],
      },
      {
        name: 'Otros animales',
        children: ['Accesorios para aves, roedores, peces o reptiles'],
      },
    ],
  },
  {
    name: 'Deporte y aire libre',
    children: [
      {
        name: 'Equipamiento deportivo',
        children: [
          'Fitness y yoga',
          'Ciclismo',
          'Deportes de raqueta',
          'Deportes acuáticos',
          'Deportes de invierno',
        ],
      },
      {
        name: 'Acampada y senderismo',
        children: [
          'Mochilas de montaña',
          'Tiendas de campaña',
          'Sacos de dormir',
          'Accesorios de camping',
        ],
      },
    ],
  },
];

async function upsertCategory({ name, slug, parentId = null }) {
  return prisma.category.upsert({
    where: { slug },
    update: { name, parentId, isActive: true },
    create: { name, slug, parentId, isActive: true },
  });
}

async function seedCategories() {
  await prisma.$connect();
  let total = 0;

  for (const root of CATEGORY_TREE) {
    const rootSlug = slugify(root.name);
    const rootDoc = await upsertCategory({
      name: root.name,
      slug: rootSlug,
      parentId: null,
    });
    total++;

    for (const group of root.children || []) {
      const groupSlug = `${rootSlug}-${slugify(group.name)}`;
      const groupDoc = await upsertCategory({
        name: group.name,
        slug: groupSlug,
        parentId: rootDoc.id,
      });
      total++;

      for (const leafName of group.children || []) {
        const leafSlug = `${groupSlug}-${slugify(leafName)}`;
        await upsertCategory({
          name: leafName,
          slug: leafSlug,
          parentId: groupDoc.id,
        });
        total++;
      }
    }
  }

  console.log(`Seed de categorías completado: ${total} categorías y subcategorías sincronizadas.`);
  await prisma.$disconnect();
}

seedCategories().catch(async (err) => {
  console.error('Error al poblar categorías:', err);
  await prisma.$disconnect();
  process.exit(1);
});
