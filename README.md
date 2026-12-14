# Visual Truck

Prototipo de aplicación web para explorar componentes de carretillas industriales en 3D y ensayar una futura integración con un asistente técnico. El objetivo es complementar un sistema RAG existente mediante visualizaciones interactivas y acciones declarativas, manteniendo separados el motor gráfico y la inteligencia artificial.

> **Estado: prototipo inicial, no MVP terminado.** El modelo incluido es una representación procedural aproximada; no es un CAD real ni una réplica validada de Jungheinrich. El chat funciona con reglas locales y no ofrece diagnósticos ni instrucciones de mantenimiento verificadas. No utilizar esta aplicación para realizar reparaciones.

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

## Funcionalidades actuales

- Visor 3D con React Three Fiber, iluminación, cuadrícula y controles de órbita, zoom y desplazamiento.
- Modelo procedural formado por piezas independientes: chasis, carrocería, batería, asiento, mástil, horquillas y dos ruedas. Es una representación conceptual simplificada.
- Selección mediante clic en el visor o en el árbol, resaltado de la pieza seleccionada e indicador de selección.
- Controles básicos de aislamiento, wireframe y restablecimiento de selección y modos.
- Chat simulado con reglas sencillas para encontrar componentes por nombre o identificador y sugerencias de preguntas. La selección actual se utiliza para responder si no se encuentra otra pieza.
- Exclusión mediante `.gitignore` de archivos CAD y modelos 3D de terceros para evitar subirlos accidentalmente.

El botón de restablecimiento actual no restaura la cámara. El chat no se comunica con un backend y no ejecuta todavía un protocolo de acciones estructurado.

## Arquitectura actual

La implementación inicial está concentrada en `src/App.tsx`: contiene los datos de las piezas, el estado de selección, la escena y el chat. `src/App.css` define la interfaz; `src/main.tsx` arranca React. El proyecto utiliza React, TypeScript, Vite, Three.js, React Three Fiber y Drei. Zustand, Zod, Lucide y Vitest están instalados, pero la arquitectura prevista y los tests aún no están implementados.

La arquitectura objetivo separará el servicio RAG, los contratos validados, el registro de modelos y componentes, el ejecutor de acciones y el controlador de escena. El backend futuro deberá enviar datos declarativos validados; nunca código JavaScript arbitrario para ejecutar en el navegador.

## CAD y licencias

No se ha descargado ni analizado ningún CAD real. La disponibilidad de descarga, formato exacto, autoría, licencia y permisos de redistribución de los siguientes recursos siguen pendientes de comprobación:

- [Reach Truck en GrabCAD](https://grabcad.com/library/reach-truck-1) y [referencia en Polyzon](https://polyzon.org/en/model/grabcad/gc-reach-truck-1): candidato CAD; no se ha verificado que corresponda a una ETV 216 ni que incluya componentes internos.
- [Jungheinrich DFG 425s en OpenGameArt](https://opengameart.org/content/forklift-jungheinrich-dfg-425s): alternativa de un modelo distinto.
- [Jungheinrich Forklift en Sketchfab](https://sketchfab.com/3d-models/jungheinrich-forklift-d659c366e24643f0b72ad0fe1ef1a60b): alternativa pendiente de revisar.
- [ETV 216i en CGTrader](https://www.cgtrader.com/3d-models/vehicle/industrial-vehicle/jungheinrich-etv-216i-reach-truck): alternativa comercial; no se ha realizado ninguna compra.

No se deben distribuir archivos de terceros hasta confirmar expresamente que su licencia lo permite. Si una descarga requiere cuenta, aceptación de condiciones o intervención manual, deberá hacerse mediante el procedimiento legítimo del proveedor. Una vez obtenido un archivo, aún habrá que analizar geometría, ensamblaje, nombres, materiales, dimensiones, unidades y posibilidad de selección y animación por pieza.

La importación STEP prevista se investigará con [occt-import-js](https://github.com/kovacsv/occt-import-js); también se prevé soporte para GLB y glTF. **Ninguno de estos cargadores está implementado todavía.**

## Trabajo pendiente

1. Implementar importadores STEP/STP y GLB/glTF, incluyendo distribución WASM, jerarquía, unidades, errores y liberación de recursos.
2. Crear un registro de modelos versionado con componentes, capacidades, animaciones y procedimientos; conservar identificadores estables y no inventar nombres técnicos para CAD importado.
3. Implementar un motor independiente de acciones declarativas y validación Zod, con restauración de estado, cancelación y errores controlados.
4. Definir y documentar el contrato versionado para respuestas REST y futuros eventos SSE; validar modelos, versiones, componentes y acciones antes de ejecutarlos.
5. Desacoplar el servicio Mock RAG, guardar las respuestas visuales y transmitir el contexto del visor al servicio.
6. Añadir procedimientos ilustrativos reproducibles con controles de avance, retroceso, pausa y reinicio; dejar claro que no son instrucciones técnicas validadas.
7. Completar las herramientas del visor: vistas, encuadre, transparencia, pantalla completa, controles de paneles y gestión de modelos grandes.
8. Añadir pruebas unitarias y, si resulta viable, una prueba de extremo a extremo; verificar visualmente la interfaz.
9. Crear la documentación técnica de arquitectura, protocolo de visualización, importación CAD, registro de assets e integración RAG.

## Comprobaciones realizadas

En la primera implementación se ejecutaron `npm run lint` y `npm run build` correctamente. El build incluye `tsc -b`; Vite informó de un bundle superior a 500 kB. No se han ejecutado tests ni se ha comprobado visualmente la aplicación en navegador. No existe aún un script de test en `package.json`.

El primer commit funcional fue `28ff6e2` (`Create initial interactive truck viewer prototype`), subido a `main`. El estado posterior puede consultarse con `git status` y `git log`.
