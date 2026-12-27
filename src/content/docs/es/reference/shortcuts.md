---
title: Atajos de teclado
description: Todos los atajos de teclado que tiene Luvin, en macOS y en Windows.
sidebar:
  order: 2
---

Esta página lista los atajos de teclado que tiene Luvin. En macOS la tecla principal es **⌘**. En Windows es **Ctrl**.

**Preferencias**, en su sección **Atajos**, lista los principales en cinco grupos: **General** (ejecutar o enviar, guardar, buscar, abrir Preferencias, cerrar diálogos y menús, abrir el menú de lo elegido), **Pestañas**, **Canvas de un workflow** (deshacer y rehacer), **Árbol** y **Git**.

## Los primeros que conviene aprender

| Atajo | Qué hace |
|---|---|
| **⌘K** (**Ctrl+K**) | Abre el buscador. Púlsalo otra vez para cerrarlo. |
| **⌘Enter** (**Ctrl+Enter**) | Ejecuta los casos marcados del workflow abierto, o envía el request abierto. |
| **⌘S** (**Ctrl+S**) | Guarda al instante. Luvin también guarda solo. |
| **⌘,** (**Ctrl+,**) | Abre **Preferencias**. |
| **Esc** | Cierra el diálogo, menú o buscador que está abierto. |

## Git

Con el repositorio de la colección abierto (mira [Git en Luvin](/es/git/overview/)):

| Atajo | Qué hace |
|---|---|
| **⌥⌘K** (**Ctrl+Alt+K**) | **Commit**: abre la ventana Commit con el cursor en el mensaje. |
| **⌘T** (**Ctrl+T**) | **Traer cambios** del remoto. |
| **⇧⌘K** (**Ctrl+Shift+K**) | **Subir** tus commits. |
| **⌘9** (**Ctrl+9**) | **Abrir u ocultar la ventana Git**. |
| **⌥⌘M** (**Ctrl+Alt+M**) | **Mensajes recientes**: los asuntos de tus últimos commits. Mira [Commit y subir](/es/git/commit-and-push/). |
| **⌥⌘B** (**Ctrl+Alt+B**) | **Quién cambió cada línea**. Mira [Ver los cambios en palabras](/es/git/changes/). |
| **⌘Enter** (**Ctrl+Enter**) | En el mensaje del commit, hace el commit. |

En la pestaña **Log** de la ventana Git, con un commit elegido:

| Atajo | Qué hace |
|---|---|
| **↑** y **↓** | Commit de arriba o de abajo. |
| **←** y **→** | Ir al commit hijo o al padre. |
| **F2** | Editar el mensaje del commit. |
| **⌥⇧⌘C** (**Ctrl+Alt+Shift+C**) | Copiar el hash del commit. |
| **⌥⌘N** (**Ctrl+Alt+N**) | Nueva rama desde el commit. |

## Buscador

**⌘K** (**Ctrl+K**) abre un cuadro de búsqueda. Escribe para encontrar un workflow, paso, ambiente, contrato, request, mock server o colección, o una acción.

| Tecla | Qué hace |
|---|---|
| **↑** y **↓** | Se mueven por los resultados. |
| **Enter** | Abre el resultado seleccionado. |
| **Esc** | Cierra el buscador. |

También puedes hacer clic en **Buscar** en la barra inferior.

### Acciones

El primer grupo del buscador, **Acciones**, reúne cosas que no son un archivo. Escribe una palabra de su nombre, como `historial` o `mock`, para encontrarlas.

| Acción | Qué hace |
|---|---|
| **Ejecutar requests** | Abre el runner con los requests de la colección. Mira [El runner](/es/runner/overview/). |
| **Ejecutar workflows** | Abre el runner con los workflows de la colección. Aparece solo cuando la colección tiene workflows. |
| **Abrir el historial** | Abre el historial de la colección: requests y ejecuciones anteriores. Mira [Historial](/es/workspaces/history/). |
| **Nuevo request** | Crea un request. |
| **Nuevo mock server** | Crea un mock server. Mira [Mock servers](/es/mocks/overview/). |

![La búsqueda abierta con ⌘K sin escribir nada: primero el grupo Acciones (Ejecutar requests, Ejecutar workflows, Abrir el historial, Nuevo request, Nuevo mock server), después Workflows y Pasos](/media/es/search-actions.webp)

## Ejecutar y guardar

| Atajo | Dónde | Qué hace |
|---|---|---|
| **⌘Enter** (**Ctrl+Enter**) | En cualquier parte | Ejecuta los casos marcados del workflow abierto. No hace nada mientras el YAML del workflow no se puede leer. |
| **⌘Enter** (**Ctrl+Enter**) | En cualquier parte de un request abierto: la URL, los headers, el body | Envía el request. Los requests WebSocket son la excepción. |
| **Enter** | La URL de un request HTTP, GraphQL o gRPC | Envía el request. Si hay una lista de sugerencias de `{{` abierta, Enter elige la sugerencia. |
| **⌘Enter** (**Ctrl+Enter**) | En **Probar** de un contrato | Envía esa operación. No ejecuta el workflow que hay detrás. |
| **⌘Enter** (**Ctrl+Enter**) | En el cuadro de **Importar desde cURL** | Importa el comando pegado. |
| **⌘Enter** (**Ctrl+Enter**) | En **Editar como JSON** del body de un request, en la pestaña Diseño | Aplica el JSON. |
| **⌘S** (**Ctrl+S**) | En cualquier parte | Guarda ahora el workspace abierto. Sin workspace no hace nada. |

Con un diálogo abierto, como **Preferencias** o un request nuevo, **⌘Enter** es de ese diálogo y no ejecuta el workflow que queda detrás.

## Pestaña Diseño

En el lienzo. Presiona **?**, o elige **Atajos de teclado** en **⋯**, para ver esta lista en la app.

| Atajo | Qué hace |
|---|---|
| **↑ ↓** | Moverse entre pasos |
| **Enter** | Abrir el paso |
| **Esc** | Cerrar el panel o dejar de elegir |
| **/** | Agregar un paso |
| **⌘Enter (Ctrl+Enter)** | Ejecutar |
| **⇧Enter (Shift+Enter)** | Ejecutar solo el paso elegido. Mira [Depurar](/es/test/debug/). |
| **⌘F (Ctrl+F)** | Buscar en el lienzo |
| **⌘Z (Ctrl+Z)** | Deshacer el último cambio del workflow. Igual que **Deshacer**. |
| **⇧⌘Z (Ctrl+Shift+Z)** | Rehacerlo. Igual que **Rehacer**. |
| **⌥↑ ⌥↓ (Alt+↑ Alt+↓)** | Mover el paso |
| **⌘D (Ctrl+D)** | Duplicar el paso |
| **⌫ (Supr)** | Quitar el paso |
| **F9** | Pausar antes del paso. Mira [Depurar](/es/test/debug/). |
| **R** | Rutas del paso |
| **M** | Minimizar el paso |
| **⇧ clic (Shift+clic)** | Elegir varios pasos |
| **⌘A (Ctrl+A)** | Elegir todos los pasos |
| **⌘C ⌘V (Ctrl+C Ctrl+V)** | Copiar y pegar pasos |
| **⇧F10 (Mayús+F10)** | Abrir el menú del paso elegido |
| **⇧1 (Shift+1)** | Ajustar el zoom |
| **?** | Ver estos atajos |

Funcionan cuando el foco no está en un campo de texto. Dentro de un campo, **⌘Z** deshace el texto que escribiste, como en cualquier programa.

El historial de **Deshacer** se conserva cuando vas a otra pestaña del workflow, como YAML o Casos, y vuelves. Si editaste el YAML entre medio, empieza de nuevo.

| Tecla | Dónde | Qué hace |
|---|---|---|
| **Esc** | El editor de rutas, o un menú en la tarjeta de un paso | Lo cierra. Mira [Agregar o cambiar una ruta](/es/design/branch-menu/). |

## Pestañas


| Atajo | Qué hace |
|---|---|
| **⌘N** (**Ctrl+N**) | **Nuevo Arazzo**: crea un archivo Arazzo nuevo. |
| **⌘W** (**Ctrl+W**) | **Cerrar**: cierra la pestaña actual. |
| **⇧⌘W** (**Ctrl+Shift+W**) | **Cerrar todas**: cierra todas las pestañas que se pueden cerrar. |

## El árbol de la barra lateral

Con el foco en una fila de la sección **REQUESTS**. Mira [Elegir varios requests y carpetas](/es/workspaces/organize-requests/).

| Atajo | Qué hace |
|---|---|
| **⌘A** (**Ctrl+A**) | Elegir todo en la carpeta; otra vez, toda la sección |
| **⌘-clic** (**Ctrl-clic**) | Sumar o quitar una fila |
| **⇧-clic** (**Mayús-clic**) | Elegir un tramo |
| **⇧↑ ⇧↓** (**Mayús+↑ Mayús+↓**) | Ampliar la selección |
| **⌘X** (**Ctrl+X**) | Cortar |
| **⌘C** (**Ctrl+C**) | Copiar |
| **⌘V** (**Ctrl+V**) | Pegar en la carpeta con el foco |
| **⌘D** (**Ctrl+D**) | Duplicar |
| **⌫** (**Supr**) | Eliminar, con confirmación |
| **⌘Z** (**Ctrl+Z**) | Deshacer lo último |
| **⇧F10** (**Mayús+F10**) | El menú de la selección |
| **Esc** | Soltar la selección o cancelar lo cortado |
| **F2** | Renombrar la fila con el foco. Funciona en todas las filas con nombre, también fuera de **REQUESTS**. |

## La barra lateral

| Atajo | Qué hace |
|---|---|
| **⌘B** (**Ctrl+B**) | Oculta o muestra la barra lateral. No hace nada mientras escribes en un campo. |

## Menús, diálogos y campos

| Tecla | Dónde | Qué hace |
|---|---|---|
| **⇧F10** (**Mayús+F10**) o la tecla de menú | Una fila, pestaña o paso con el foco | Abre su menú, lo mismo que un clic derecho o su **⋯**. Mira [Menús y clic derecho](/es/get-started/interface/#menús-y-clic-derecho). |
| **↑** y **↓** | Un menú abierto | Se mueven por los elementos, saltando separadores, títulos y elementos apagados. |
| **Inicio** y **Fin** | Un menú abierto | Van al primer y al último elemento. |
| **→** y **←** | Un menú abierto | Abren un submenú, como **Mover a ›**, y vuelven. |
| **Enter** o **Espacio** | Un menú abierto | Eligen el elemento. |
| **Esc** | Diálogos, menús y el buscador | Los cierra. Incluye **Preferencias**, la pantalla de bienvenida, los menús **⋯** y el menú del workspace. |
| **F2** | Una fila de la barra lateral | Abre su nombre para renombrarlo ahí mismo. Mira [Renombra ahí mismo](/es/get-started/sidebar/#renombra-ahí-mismo). |
| **Esc** | Un campo que estás renombrando | Cancela el cambio y conserva el nombre anterior. |
| **Enter** | Un campo que estás renombrando, como un ambiente o una colección | Guarda el nombre nuevo. |
| **Enter** | El campo **Otro (Enter)** del status esperado de un caso | Agrega ese status. |
| **Enter** | El diálogo para elegir un elemento de una lista | Continúa con tu elección. Mira [Listas](/es/test/lists/). |
| **↑** y **↓** | Una lista de sugerencias de `{{` | Se mueven por las sugerencias. |
| **Enter** o **Tab** | Una lista de sugerencias de `{{` | Inserta la sugerencia seleccionada. |
| **Esc** | Una lista de sugerencias de `{{` | Cierra las sugerencias. |
| **↑** y **↓** | El selector de método de un request | Se mueven por los métodos. |
| **Esc** | La búsqueda de la barra lateral | La cierra. |

## Cambiar tamaños con el teclado

Cada divisor puede recibir el foco con **Tab**. Entonces:

| Divisor | Teclas |
|---|---|
| El panel de resultados (**Cambiar el ancho del panel de resultados**) | **↑** y **↓** cambian su altura en 40 píxeles. |
| El panel de operaciones y el panel de detalle del paso, en la pestaña Diseño | **←** y **→** cambian el ancho en 12 píxeles. Con **Shift**, en 40. |
| El request y su respuesta | **↑** y **↓** mueven la línea. **Inicio** y **Fin** la llevan a un extremo. |

Haz doble clic en un divisor para devolverlo a su tamaño original.

## Siguiente

- [La interfaz](/es/get-started/interface/)
- [Ejecutar un workflow](/es/test/run/)
