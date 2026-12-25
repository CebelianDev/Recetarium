import type { AppState, Recipe } from '../domain/types';
import shakshukaImg from '../../assets/shakshuka.jpg';
import pastaLimonImg from '../../assets/pasta-limon.jpg';
import cremaCalabazaImg from '../../assets/crema-calabaza.jpg';
import bizcochoImg from '../../assets/bizcocho.jpg';

/** Datos semilla iniciales de la app. */
export const seedRecipes: Recipe[] = [
  {
    id: 'shakshuka',
    title: 'Shakshuka con tomate asado',
    description:
      'Huevos escalfados en salsa especiada de tomate y pimiento rojo, listos para mojar pan recién tostado.',
    minutes: 25,
    portions: 2,
    difficulty: 'Fácil',
    category: 'Desayunos',
    tags: ['momento:desayuno', 'momento:cena', 'dieta:vegetariana', 'cocina:mediterranea'],
    origin: 'seed',
    badge: 'Desayuno y cena',
    image: shakshukaImg,
    ingredients: [
      { name: 'Huevos camperos', amount: '4 uds', aisle: 'Lácteos y huevos' },
      { name: 'Tomate triturado natural', amount: '400 g', aisle: 'Frescos y verdura' },
      { name: 'Pimiento rojo asado', amount: '1 ud', aisle: 'Frescos y verdura' },
      { name: 'Dientes de ajo y comino', amount: '2 uds', aisle: 'Despensa y pasta' },
      { name: 'Aceite de oliva virgen extra', amount: '2 cdas', aisle: 'Despensa y pasta' },
    ],
    steps: [
      'Sofríe el ajo picado y el pimiento en la sartén con aceite de oliva durante 5 minutos a fuego medio.',
      'Añade el tomate triturado, el comino y una pizca de sal. Cocina a fuego suave 10 minutos hasta que espese.',
      'Haz cuatro huecos en la salsa, casca los huevos y tapa la sartén 5 minutos hasta que la clara cuaje.',
    ],
    createdByUser: false,
    featured: true,
  },
  {
    id: 'pasta-limon',
    title: 'Pasta fresca al limón y albahaca',
    description:
      'Pasta fresca con limón, albahaca y parmesano, cremosa y lista en menos de veinte minutos.',
    minutes: 18,
    portions: 2,
    difficulty: 'Fácil',
    category: 'Almuerzos',
    tags: [
      'momento:almuerzo',
      'momento:comida',
      'dieta:vegetariana',
      'cocina:italiana',
      'tipo:pasta',
    ],
    origin: 'seed',
    image: pastaLimonImg,
    ingredients: [
      { name: 'Tagliatelle frescos', amount: '250 g', aisle: 'Despensa y pasta' },
      { name: 'Limones frescos', amount: '2 uds', aisle: 'Frescos y verdura' },
      { name: 'Albahaca fresca', amount: '1 manojo', aisle: 'Frescos y verdura' },
      { name: 'Queso parmesano rallado', amount: '80 g', aisle: 'Lácteos y huevos' },
      { name: 'Aceite de oliva virgen extra', amount: '2 cdas', aisle: 'Despensa y pasta' },
    ],
    steps: [
      'Cuece los tagliatelle en agua con sal hasta que estén al dente; reserva un vaso del agua de cocción.',
      'Saltea el ajo laminado en aceite con la ralladura y el zumo de limón un par de minutos.',
      'Mezcla la pasta con la salsa, la albahaca picada y el parmesano; ajusta con el agua de cocción hasta que quede cremosa.',
    ],
    createdByUser: false,
  },
  {
    id: 'crema-calabaza',
    title: 'Crema de calabaza asada',
    description:
      'Crema suave de calabaza asada con un toque de nuez moscada y semillas tostadas por encima.',
    minutes: 35,
    portions: 4,
    difficulty: 'Fácil',
    category: 'Sopas y cremas',
    tags: [
      'momento:comida',
      'momento:cena',
      'dieta:vegetariana',
      'tipo:sopas',
      'temporada:otono',
    ],
    origin: 'seed',
    image: cremaCalabazaImg,
    ingredients: [
      { name: 'Calabaza', amount: '800 g', aisle: 'Frescos y verdura' },
      { name: 'Cebolla', amount: '1 ud', aisle: 'Frescos y verdura' },
      { name: 'Patata', amount: '1 ud', aisle: 'Frescos y verdura' },
      { name: 'Caldo de verduras', amount: '750 ml', aisle: 'Despensa y pasta' },
      { name: 'Nata para cocinar', amount: '100 ml', aisle: 'Lácteos y huevos' },
      { name: 'Semillas de calabaza tostadas', amount: '2 cdas', aisle: 'Despensa y pasta' },
    ],
    steps: [
      'Asa la calabaza troceada con un chorro de aceite a 200 °C durante 30 minutos.',
      'Pocha la cebolla y sofríe la patata; añade la calabaza asada y cubre con caldo.',
      'Tritura hasta que quede fina, añade la nata y la nuez moscada, y sirve con las semillas tostadas.',
    ],
    createdByUser: true,
  },
  {
    id: 'bizcocho-naranja',
    title: 'Bizcocho de naranja y oliva',
    description:
      'Bizcocho casero de naranja y aceite de oliva, jugoso y perfecto para la merienda.',
    minutes: 45,
    portions: 8,
    difficulty: 'Media',
    category: 'Postres',
    tags: ['momento:merienda', 'dulce:postre', 'dulce:reposteria', 'temporada:invierno'],
    origin: 'seed',
    image: bizcochoImg,
    ingredients: [
      { name: 'Huevos', amount: '4 uds', aisle: 'Lácteos y huevos' },
      { name: 'Naranjas', amount: '2 uds', aisle: 'Frescos y verdura' },
      { name: 'Harina de trigo', amount: '250 g', aisle: 'Despensa y pasta' },
      { name: 'Azúcar', amount: '180 g', aisle: 'Despensa y pasta' },
      { name: 'Aceite de oliva suave', amount: '100 ml', aisle: 'Despensa y pasta' },
      { name: 'Levadura química', amount: '1 sobre', aisle: 'Despensa y pasta' },
    ],
    steps: [
      'Precalienta el horno a 180 °C y engrasa un molde redondo.',
      'Bate los huevos con el azúcar; incorpora la ralladura de naranja, su zumo y el aceite.',
      'Añade la harina con la levadura tamizada, hornea 40 minutos y deja enfriar antes de desmoldar.',
    ],
    createdByUser: true,
  },
];

export const seedState: AppState = {
  recipes: seedRecipes,
  shopping: {
    selectedRecipeIds: [],
    extras: [],
  },
  pantry: {
    owned: [],
  },
};
