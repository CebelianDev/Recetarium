# Recetarium

App móvil de recetas de cocina, escrita en **React + TypeScript** (Vite) y empaquetada para Android con **Capacitor**.

## Arquitectura

El proyecto sigue **Vertical Slice Architecture (VSA)**: el código se organiza por funcionalidad (slices), y cada slice agrupa lo que necesita (UI y, cuando aplica, lógica de dominio/aplicación).

## Por qué esta tecnología

El trabajo diario es maquetar pantallas: con Vite el HMR refleja cada cambio al instante en el navegador, y Gradle/Android solo interviene al generar el APK final. La persistencia local usa **Dexie (IndexedDB)**, una BD en el dispositivo escalable a muchas recetas, sin depender de servicios externos.

## Estructura

```
src/
├── app/                     # shell, navegación por pestañas y estado global (useRecetarium)
├── shared/                  # kernel mínimo compartido
│   ├── domain/              # tipos: Recipe, ingredientes, categorías, pasillos
│   ├── data/                # BD Dexie (db.ts), datos semilla y migración v1
│   ├── storage/             # lectura/limpieza del legado localStorage v1 (migración)
│   └── ui/                  # Icon (Material Symbols) y tarjetas de receta
├── assets/                  # imágenes de la app
└── features/                # un slice por funcionalidad
    ├── welcome/             # bienvenida / onboarding
    ├── home/                # inicio (destacada + rápidas)
    ├── categories/          # explorar categorías
    ├── search/              # búsqueda y filtros
    ├── detail/              # detalle de receta + modo cocina
    ├── favorites/           # favoritos (buscar + ordenar)
    ├── create/              # crear / editar receta
    ├── myrecipes/           # mis recetas
    └── shopping/            # lista de la compra por pasillos
```

Cada slice lleva su `presentation/` y, cuando la lógica lo justifica, capas `domain/` (tipos de búsqueda) y `application/` (hooks: filtrado, agrupación de la compra, feed de inicio).

## Diseño

- Tokens en `src/index.css` (`:root`): tinta `#0E0E12`, lima `#EAFF66`/`#D9FF00`, terracota `#FF2E54`, superficies `#F9F9F6`/`#F0F0EA`/`#E4E4DC`, borde `#C8C8BE`.
- Tipografías: Crimson Pro (titulares), Lato (UI) y Source Code Pro (mono); iconos Material Symbols.

## Desarrollo

```bash
npm install
npm run dev      # servidor de desarrollo con HMR
```

## Build web

```bash
npm run build    # compila TypeScript y genera dist/
```

## Generar el APK (Android)

```bash
npm run build
npx cap sync android
cd android && ./gradlew assembleDebug
# salida: android/app/build/outputs/apk/debug/app-debug.apk
```

Requisitos: JDK 21 y Android SDK configurado (`ANDROID_HOME` o un `android/local.properties` local con `sdk.dir`, que no debe commitearse).
