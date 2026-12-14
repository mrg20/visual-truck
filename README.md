# Visual Truck

Aplicación web para desmontar, sustituir y montar los conjuntos de una carretilla en 3D. La vista principal muestra el vehículo. Los controles de montaje aparecen al seleccionar una pieza.

> **Simulación visual**. Las relaciones de montaje pertenecen al modelo y son ilustrativas para explorar su estructura.

## Inicio rápido

Requisitos: Node.js 22.12 o superior y npm. La instalación y compilación se comprobaron con Node.js 22.14.0 y npm 10.9.2.

```bash
npm install
npm run dev
```

Abre la URL que muestra Vite en la terminal, normalmente `http://localhost:5173`. El servidor no se inicia automáticamente al clonar el repositorio.

```bash
npm run lint     # Análisis estático con oxlint
npm run build    # Comprobación TypeScript y compilación de producción
npm run preview  # Sirve localmente la compilación ya generada
```

## Publicación

[Visual Truck en GitHub Pages](https://mrg20.github.io/visual-truck/). El flujo de GitHub Actions ejecuta lint, las pruebas y la compilación, y publica el contenido de `dist` con la ruta de GitHub Pages de este repositorio.

## Desmontaje y sustitución

- Haz clic en una pieza del modelo o búscala desde **Parts**. La lista también incluye las piezas ocultas y las retiradas.
- Si otra pieza impide el acceso, el panel muestra el orden de desmontaje y ofrece la siguiente acción. Para la batería, retira primero el asiento y la cubierta.
- Retira la pieza seleccionada y elige **Fit replacement** para montar una sustitución o **Refit previous part** para volver a montar la pieza anterior.
- Las piezas retiradas se desplazan a la zona de montaje situada junto a la carretilla. Haz clic en una pieza o en su etiqueta para volver a montarla. El visor indica qué pieza debe montarse o retirarse antes si el acceso está bloqueado. Después de sustituir la batería, instala la cubierta y luego el asiento.
- Usa **Undo** para deshacer cambios o **Restore original assembly** en la lista de piezas para volver al montaje inicial. Recargar la página recupera el montaje inicial.
- Arrastra la escena para orbitar, usa la rueda para acercar o alejar y arrastra con el botón derecho para desplazar la cámara. En pantallas táctiles, arrastra con un dedo o pellizca con dos.

## Arquitectura actual

- `src/truck/specification.ts` contiene las dimensiones, los conjuntos, sus puntos de montaje y sus relaciones de acceso.
- `src/truck/Forklift.tsx` crea los diecinueve conjuntos seleccionables mediante perfiles, geometría de revolución y primitivas de Three.js. El eje X apunta hacia las horquillas y el eje Y es vertical.
- `src/truck/TruckScene.tsx` configura la cámara, la iluminación y la interacción con React Three Fiber y Drei.
- `src/truck/assembly.ts` aplica las relaciones de acceso y valida las acciones de montaje.
- `src/App.tsx` conecta el visor con el panel de instrucciones, el catálogo y el historial de cambios.

La arquitectura objetivo separará el servicio RAG, los contratos validados, el registro de modelos y componentes, el ejecutor de acciones y el controlador de escena. El backend futuro enviará datos declarativos validados.

## CAD y licencias

El visor usa geometría generada en el proyecto.

La importación STEP prevista se investigará con [occt-import-js](https://github.com/kovacsv/occt-import-js); también se prevé soporte para GLB y glTF. **Ninguno de estos cargadores está implementado todavía.**

## Trabajo pendiente

1. Implementar importadores STEP/STP y GLB/glTF, incluyendo distribución WASM, jerarquía, unidades, errores y liberación de recursos.
2. Crear un registro de modelos versionado con componentes, capacidades, animaciones y procedimientos; conservar identificadores estables y no inventar nombres técnicos para CAD importado.
3. Implementar un motor independiente de acciones declarativas y validación Zod, con restauración de estado, cancelación y errores controlados.
4. Definir y documentar el contrato versionado para respuestas REST y futuros eventos SSE; validar modelos, versiones, componentes y acciones antes de ejecutarlos.
5. Desacoplar el servicio Mock RAG, guardar las respuestas visuales y transmitir el contexto del visor al servicio.
6. Añadir procedimientos ilustrativos reproducibles con controles de avance, retroceso, pausa y reinicio; dejar claro que no son instrucciones técnicas validadas.
7. Añadir transparencia, controles de paneles y gestión de modelos grandes.
8. Añadir pruebas unitarias y, si resulta viable, una prueba de extremo a extremo; verificar visualmente la interfaz.
9. Crear la documentación técnica de arquitectura, protocolo de visualización, importación CAD, registro de assets e integración RAG.

## Comprobaciones realizadas

La validación incluye `npm run lint`, `npm run build`, `npx vitest run` y comprobaciones en Chrome del desmontaje, la sustitución, el historial y el diseño móvil.
