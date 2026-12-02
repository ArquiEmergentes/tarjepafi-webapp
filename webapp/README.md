# TarjePAFI · Aplicación web

Aplicación web de **TarjePAFI** (PafiSolutions): solución Smart Campus con credenciales NFC y lectores IoT para la **UPC, sede San Miguel**.
Tiene las vistas de **Administrador** y **Docente**, y un **Simulador de lector NFC** dentro de la vista del administrador.

Todo lo que se ve sale del **backend de TarjePAFI** (Spring Boot, desplegado en Azure). El backend es el que manda: valida, aplica las reglas de negocio (asistencia, accesos, estados de tarjetas y lectores, reservas, reportes) y la web solo muestra lo que devuelve y envía las acciones del usuario.

---

## Contenido

1. [Cómo correrla](#1-cómo-correrla)
2. [La API y el arranque en frío](#2-la-api-y-el-arranque-en-frío)
3. [Usuarios demo](#3-usuarios-demo)
4. [Hora del campus](#4-hora-del-campus)
5. [Arquitectura DDD](#5-arquitectura-ddd)
6. [Trazabilidad User Story → pantalla → API → cómo probarla](#6-trazabilidad-user-story--pantalla--api--cómo-probarla)
7. [Guion de la demo con Wokwi](#7-guion-de-la-demo-con-wokwi)
8. [Pendientes para el backend](#8-pendientes-para-el-backend)
9. [Fuera de alcance](#9-fuera-de-alcance)

---

## 1. Cómo correrla

**Requisitos:** Node.js 20.19+ (probado con Node 24) y npm 10+.

```bash
cd webapp
npm install
npm start
```

La aplicación queda en **http://localhost:4781**. Ese puerto es el que el backend admite por CORS; no uses otro.

| Script | Qué hace |
|---|---|
| `npm start` | Servidor de desarrollo en el puerto 4781 (`ng serve --port 4781`) |
| `npm run build` | Compilación de producción (`ng build`) |
| `npm test` | Tests unitarios (Vitest) |

> **Windows:** si `npm test` falla en todas las suites con *"Vitest failed to find the runner"*, revisa que la ruta de la terminal empiece con `C:\` en mayúscula (por ejemplo, abre PowerShell y haz `Set-Location 'C:\…\webapp'`). Con `c:\` en minúscula Vitest carga dos veces su runner.

---

## 2. La API y el arranque en frío

| | |
|---|---|
| API (por defecto) | `https://tarjepafi-api-pafi7k2.azurewebsites.net/api/v1` |
| Swagger | `https://tarjepafi-api-pafi7k2.azurewebsites.net/swagger-ui.html` |
| Contrato | `tarjepafi-backend/docs/API.md` y `docs/FRONTEND_HANDOFF.md` |

La URL está en `src/environments/environment.ts` y `environment.development.ts`. Para usar un backend local (`tarjepafi-backend` con el perfil `dev,demo`), descomenta en `environment.development.ts` la línea `apiBaseUrl: 'http://localhost:8080/api/v1'`.

**Arranque en frío.** El backend de Azure se detiene entre sesiones de trabajo: la primera petición puede tardar **hasta un minuto**, y tras un reinicio los datos de la demo necesitan unos **2 minutos más** (hasta que `GET /iot/readers/RDR-A-301` responda 200). Mientras tanto la web muestra **"Conectando con el servidor…"** abajo al centro. Si una petición pasa de 90 s o no hay respuesta, aparece **"No pudimos conectar con el servidor"** con el botón **Reintentar**. Si te pasa, espera un minuto y reintenta; si sigue, avisa al dueño del backend.

**Origen desplegado.** Si publicas la web en otro dominio, ese origen debe agregarse a `CORS_ALLOWED_ORIGINS` del backend.

### Cómo habla la web con la API

- **Sesión:** `POST /auth/sign-in` devuelve un token (8 h, sin refresh). Se guardan `token` y `user` (nunca la contraseña), en `localStorage` con **Recordarme** o en `sessionStorage` sin él. Al recargar se revalida con `GET /auth/me`. Un `401` fuera del login cierra la sesión y lleva al login con *"Tu sesión expiró. Inicia sesión otra vez."*.
- **Errores:** la API responde problem documents (RFC 9457) con un `code` estable. Cada `code` tiene su texto en `errors.*` (`public/i18n/es.json` y `en.json`); un `code` desconocido muestra un mensaje genérico. Los `fields` de `VALIDATION_FAILED` y los `errors` de `READER_CONFIGURATION_INVALID` se pintan bajo su campo.
- **En vivo:** no hay push; las pantallas hacen polling. Lecturas NFC, registros de acceso y la asistencia de una clase: cada 2 s, con cursor (`after`). Lectores, dashboard y reservas en curso: cada 5 s. El polling se detiene al salir de la pantalla.
- **Fechas:** son locales del campus y sin zona (`2026-10-07T10:00:00`); se envían y se muestran tal cual, sin pasar por la zona del navegador.
- **Valores nuevos:** si la API agrega un estado nuevo, el badge lo muestra en tono neutro con su propio texto, sin romper la vista.

---

## 3. Usuarios demo

| Correo | Contraseña | Rol | Al iniciar sesión |
|---|---|---|---|
| `admin@upc.edu.pe` | La entrega el dueño del backend (en Azure no es la del repositorio) | Administrador | Dashboard |
| `docente@upc.edu.pe` | `Docente123*` | Docente (Carlos Mendoza Ríos, D0001) | Mis sesiones |
| `lparedes@upc.edu.pe` | `Docente123*` | Docente (Lucía Paredes Vega, D0002) | Mis sesiones |
| `u202312966@upc.edu.pe` | `User123*` | Estudiante (Javier Gonzales Paredes) | Pantalla informativa |
| `trabajador@upc.edu.pe` | `User123*` | Trabajador (T0001) | Pantalla informativa |
| `jsalazar@upc.edu.pe` | `Docente123*` | Docente **INACTIVE** | *"Tu cuenta no está habilitada…"* |
| `soporte@upc.edu.pe` | `Admin123*` | Admin **SUSPENDED** | *"Tu cuenta no está habilitada…"* |

Con el backend local, el administrador usa `Admin123*`.

Estudiantes y trabajadores no tienen vistas en la web (el backend no tiene rutas para ellos): ven *"Tu credencial TarjePAFI funciona en los lectores del campus. La plataforma web es para administración y docentes."* con **Cerrar sesión**.

---

## 4. Hora del campus

Las reglas de horario las aplica el backend con un **reloj simulado** (`GET /simulation/clock`), no con la hora del computador. En la demo empieza el **miércoles 7 de octubre de 2026 a las 09:50**, 10 minutos antes de la clase *Aplicaciones Web* del docente demo (Aula A-301, 10:00–11:30).

- Se ve siempre en el header y se vuelve a leer cada 30 s.
- El **administrador** la mueve desde el header (fecha y hora exactas, +5 min, +15 min, +1 h o *Inicio de la demo*) o desde el Simulador NFC. Se envía con `PUT /simulation/clock`.
- **Ojo:** un salto de más de unos minutos deja los lectores **Sin conexión** hasta su siguiente heartbeat (el de Wokwi envía uno por minuto). Espera a que vuelvan a *Activo* antes de pasar una tarjeta, o mueve el reloj en pasos cortos.

---

## 5. Arquitectura DDD

Angular 21 (standalone components, signals, control flow `@if`/`@for`), TypeScript `strict` y Angular Material con el tema del Design System de TarjePAFI. Cada bounded context se carga de forma diferida.

```
src/app/
  shared/                 Kernel compartido: endpoint base (listas, detalle, acciones, PUT/PATCH/DELETE,
                          cursor), interceptor de autenticación, errores RFC 9457, polling, reloj del campus,
                          aviso de conexión, layout por rol y componentes del Design System.
  iam/                    Sign-in, sesión, guards por rol, perfil y pantalla informativa.
  credentials/            Tarjetas, titulares, historial, permisos por espacio y verificación de matrículas.
  academic-attendance/    Vistas del docente: sesiones del día, roster en vivo, edición, justificación,
                          confirmación de pendientes, asistencia docente y reuniones.
  space-facility/         Espacios, registros de acceso, reservas, jornadas y presencias en el campus.
  iot-monitoring/         Lectores, telemetría, incidencias, lecturas NFC en vivo y simulador.
  data-management/        Dashboard del día y reportes.
```

Cada contexto tiene cuatro capas:

| Capa | Contenido | Ejemplos |
|---|---|---|
| `domain/model` | Entidades con los datos que devuelve la API y lo que necesita la vista (sin reglas del backend) | `Credential.can('BLOCK')` lee `availableActions`; `CardTapEvent.displayTone()` |
| `application` | Stores con signals y casos de uso que llaman a la API | `CredentialsStore`, `ReadersStore`, `TeacherWorkspace`, `ReportsStore`, `ReservationsService` |
| `infrastructure` | Resources (DTO), assemblers y endpoints. **Ningún componente llama a `HttpClient`** | `CredentialsApiEndpoint`, `ClassSessionsApi`, `SpacesApiEndpoint` |
| `presentation` | Vistas, componentes y rutas | `credential-list`, `simulator`, `session-detail`, `reservations` |

**Qué no hace la web** (lo hace el backend): resolver lecturas NFC, tomar o cerrar asistencias, calcular PRESENT o LATE, decidir accesos, marcar lectores OFFLINE o abrir incidencias, validar transiciones de tarjetas o lectores, calcular reportes o el dashboard, liberar reservas, generar ids. Los botones se habilitan según `availableActions` y los errores llegan con su `code`.

**Entre contextos** solo se comparten ids (`cardHolderId`, `spaceId`, `readerId`). Cuando una vista necesita datos de otro contexto, los pide a su servicio de aplicación: `SpaceCatalog` (nombres de espacios), `CredentialDirectory` (titulares y tarjetas), `ReadersStore` y `CredentialsStore` (conteos del dashboard).

**Design System:** tokens en `src/styles.scss`, Plus Jakarta Sans e Inter, badges siempre con icono + texto, skeletons durante la carga y estados de vacío y error en cada vista. Interfaz en español e inglés (selector ES/EN).

---

## 6. Trazabilidad User Story → pantalla → API → cómo probarla

Pantallas del administrador: **A1** Dashboard · **A2** Credenciales · **A3** Verificar matrículas · **A4** Lectores IoT · **A5** Simulador NFC · **A6** Registros de acceso · **A7** Reportes · **A8** Espacios · **A9** Reservas · **A10** Jornadas del personal.
Pantallas del docente: **D1** Mis sesiones · **D2** Sesión de clase · **D3** Mi asistencia docente · **D4** Mis reuniones · **D5** Mi perfil.

Salvo que se indique otra cosa, cada prueba parte de los datos de la demo recién cargados y la hora del campus en **miércoles 09:50**. Tarjetas de la demo: estudiante `01:02:03:04` (U202312966), docente `04:11:22:33` (D0001), trabajador `11:22:33:44` (T0001), bloqueada `55:66:77:88`, no registrada `AA:BB:CC:DD`. En el Simulador están como accesos rápidos.

| US | Qué cubre | Pantalla | Rutas de la API | Cómo probarla |
|---|---|---|---|---|
| US01 | Asistencia del estudiante | A5 → D2 | `POST /iot/readers/{id}/taps`, `GET /class-sessions/{id}`, `GET /class-sessions/{id}/attendance?after=` | A5: lector `RDR-A-301`, tarjeta *Estudiante* → **Pasar tarjeta**. En D2 (docente) el estudiante aparece **Pendiente** en unos segundos. Otra vez → *"Tu asistencia ya fue registrada"*. |
| US02 | Confirmación al estudiante | A5 | `POST /iot/readers/{id}/taps` | La pantalla del lector muestra *"Asistencia tomada · Aplicaciones Web · 10:00–11:30"* en verde. |
| US03 | Reserva de espacios | A9 | `POST /spaces/{id}/reservations`, `GET /spaces/{id}/reservations`, `GET /reservations/{id}`, `POST /reservations/{id}/cancel` | A9 → **Nueva reserva**: titular U202312966, espacio `CUB-L01`, horario futuro → *Confirmada*. Horario pasado → *"El horario debe ser posterior a la hora actual del campus."*; espacio `A-301` → *"Este espacio no admite reservas…"*; un trabajador → *"El espacio no admite el rol de este titular."*. **Cancelar** → *Cancelada*. |
| US04 | Horario de clase | A5 | `POST /iot/readers/{id}/taps` | El mensaje del lector incluye curso y horario. Fuera de la ventana de la clase → *"No hay una clase en curso en esta aula"*. |
| US06 | Gestión de espacios | A8 | `GET /spaces`, `POST /spaces`, `PATCH /spaces/{id}/status` | A8 → **Registrar espacio** con un código existente → error bajo *Código*. En un aula → **Poner en mantenimiento**; en A5 una tarjeta en su lector → *"Acceso denegado"* y en A6 motivo *Espacio en mantenimiento*. **Habilitar** la devuelve. |
| US10 | Baja de tarjeta | A2 | `POST /credentials/{id}/deactivate`, `GET /credentials/{id}/history` | Abrir una tarjeta activa → **Dar de baja** → confirmar. Pasa a *Desactivada* y aparece en el historial. |
| US11 | Vincular titular | A2 | `GET /card-holders?code=`, `POST /credentials/{id}/link-holder` | **Vincular titular** con un código inexistente → *"No encontramos un titular con ese código."*; con el titular actual → *"La tarjeta ya está vinculada a ese titular."*. |
| US12 | Acceso a áreas restringidas | A5 → A6 · A8 | `POST /iot/readers/{id}/taps`, `GET /access-records`, `PATCH /spaces/{id}/access-policy` | Tarjeta *Estudiante* en `RDR-D-003` (Sala de Servidores) → *"Acceso denegado"*; en A6 aparece en vivo con *Sin permiso para el espacio*. En A8 se cambia la política y los roles del espacio. |
| US13 | Reactivación de tarjetas | A2 | `POST /credentials/{id}/block`, `POST /credentials/{id}/reactivate` | **Bloquear** sin nota → el botón exige la nota; con nota → *Bloqueada*. **Reactivar** → *Activa*. Una tarjeta de un estudiante con matrícula pendiente → *"El estudiante no completó su matrícula…"*. |
| US14 | Permisos por tarjeta | A2 (Permisos) | `GET/PUT/DELETE /credentials/{id}/permissions/{spaceId}` | Pestaña **Permisos**: agregar *Permitir* en un laboratorio → se ve la excepción junto a los roles del espacio. En A5 esa tarjeta en el lector del laboratorio → *"Acceso concedido"*. **Quitar excepción** la borra. |
| US15 | Desactivación por matrícula | A3 | `GET /credentials/enrollment-verification/preview`, `POST /credentials/enrollment-verification` | A3 lista las tarjetas que se desactivarían (vista previa del backend) → **Ejecutar verificación** → resumen *"N desactivadas, M sin cambios"*. ⚠️ Incluye a U202310685, que se usa en la demo: hazlo al final. |
| US16 | Asistencia del docente | A5 → D2 | `POST /iot/readers/{id}/taps`, `GET /class-sessions/{id}` | Tarjeta *Docente* en `RDR-A-301` → *"Llegada registrada · … · N asistencias confirmadas"*. En D2 los Pendiente pasan a Presente y la sesión a *En curso*. |
| US17 | Horas de trabajo del docente | A5 → D3 | `GET /class-sessions/attendance/mine` | Hora 11:20 y otra pasada del docente → *"Salida registrada · Duración 1 h 30 min"*. D3 muestra llegada, salida y duración. |
| US18 | Confirmación al docente | A5 | `POST /iot/readers/{id}/taps` | Cada pasada del docente muestra su confirmación en la pantalla del lector. |
| US19 | Jornadas del personal | A10 | `GET /work-shifts`, `GET /card-holders?role=STAFF` | A10 → filtrar por T0001 → jornadas con entrada, salida, tiempo trabajado y estado. |
| US20 | Historial de asistencia docente | D3 | `GET /class-sessions/attendance/mine` | Como docente → **Mi asistencia docente**: fechas, llegada, salida, duración y estado. |
| US21 | Asistencia en reuniones | D4 | `GET /class-sessions/meetings/mine` | Como docente → **Mis reuniones**: capacitación del jueves y reunión de coordinación, con su marca. |
| US22 | Llegada a clases | A5 → D1 · D2 | `GET /class-sessions/mine?date=` | Tras la llegada del docente, D1 y D2 muestran *Mi llegada* y la sesión *En curso*. |
| US23 | Duración de clases | A5 → D2 · D3 | `GET /class-sessions/{id}` | Tras la salida, la sesión queda *Finalizada* y los matriculados sin marca, *Ausente* (lo hace el backend). |
| US24 | Cierre de turno | A5 → A10 · A6 | `POST /iot/readers/{id}/taps`, `GET /work-shifts`, `GET /card-holders/{id}/campus-presences` | Hora 15:00, tarjeta *Trabajador* en `RDR-T-003` (salida) → *"Salida registrada · … trabajadas"*. En A10 la jornada de T0001 pasa a *Cerrada*. Al elegir a T0001 se ven sus presencias y el total de horas del rango. |
| US25 | Curso y materia | D1 · D2 | `GET /class-sessions/mine` | D1 muestra la próxima sesión con curso, materia, sección, aula y horario. |
| US28 | Liberación de reservas | A9 | `GET /reservations/active`, `GET /spaces/{id}/reservations` | Reservar `CUB-L01` desde los próximos minutos. Mover la hora a inicio + 11 min y esperar un minuto → la reserva queda *Liberada*. Con check-in (tarjeta *Estudiante* en `RDR-K-003` dentro de los 10 min) → *En uso* y el espacio *Ocupado* en A8. |

Pantallas sin user story específica:

| Pantalla | Rutas de la API | Cómo probarla |
|---|---|---|
| Login | `POST /auth/sign-in`, `GET /auth/me` | `admin@gmail.com` → *"Ingresa un correo institucional válido."*; contraseña errada → *"Correo o contraseña incorrectos."*; `soporte@upc.edu.pe` → *"Tu cuenta no está habilitada…"*; 5 intentos fallidos → *"Demasiados intentos. Vuelve a intentarlo en N minutos."*. Admin en `/teacher/sessions` → *Acceso denegado*. |
| A1 Dashboard | `GET /dashboard?date=`, `GET /iot/readers`, `GET /credentials`, `GET /spaces/{id}/occupancy` | Asistencia por estado, accesos, lectores, credenciales, ocupación del campus y lecturas por hora. Se actualiza solo cada 5 s: pasa una tarjeta en A5 y mira *Actividad reciente*. |
| A4 Lectores IoT | `GET/POST /iot/readers`, `GET /iot/readers/{id}`, `PUT /iot/readers/{id}/configuration`, acciones, `GET /iot/incidents`, `POST /iot/incidents/{id}/resolve` | Registrar `RDR-A-301` → *"Ya existe un lector con ese ID."*; `LECTOR-1` → error de formato en *ID*. Configuración con firmware `2.4` → error bajo *Versión de firmware*. Incidencia abierta → **Marcar como resuelta**. |
| A5 Simulador | `POST /iot/readers/{id}/taps`, `GET /iot/tap-events?after=`, `GET /iot/tap-events/{id}` | Tarjeta *Bloqueada* → pantalla roja *"Tarjeta inactiva…"*. *No registrada* → *"Tarjeta no registrada"*. Las lecturas de Wokwi aparecen en *Lecturas en vivo* con origen *Lector (Wokwi)*. |
| A7 Reportes | `POST /reports/{tipo}`, `GET /reports`, `GET /reports/{id}` | **Generar** semanal sin fechas → *Generando* → *Generado* en unos 2 s. Periodo invertido → *"El periodo no es válido."*. Detalle → **Exportar CSV**. |
| D2 Edición | `PUT /class-sessions/{id}/attendance/{studentId}`, `POST .../justify`, `POST /class-sessions/{id}/confirm-pending` | **Editar** o **Justificar** con motivo → *Editado por el docente* / *Justificado*. Con la sesión sin empezar → *"La sesión aún no ha comenzado."*. **Confirmar pendientes** sin pendientes → *"No hay asistencias pendientes por confirmar."*. |

---

## 7. Guion de la demo con Wokwi

El dueño del backend entrega la URL del proyecto público de Wokwi. Un lector lee una tarjeta en el MFRC522 simulado; el resultado llega a la API en un par de segundos y la web lo muestra. Antes del ensayo, el dueño del backend reinicia los datos.

| # | Acción | El lector muestra | La web debe mostrar |
|---|---|---|---|
| 1 | Iniciar el proyecto de Wokwi | Pantalla de espera | A4: `RDR-A-301` *Activo* con última conexión reciente (Simulador → *Lectores de la demo*) |
| 2 | El admin pone la hora en 10:00 (header → *Hora del campus*) | | La hora nueva en el header |
| 3 | Tarjeta del docente (NFC Tag) | *"Llegada registrada"* | D2: clase `ses-02-7` *En curso* y *Mi llegada* con hora |
| 4 | Tarjeta del estudiante (azul) | *"Asistencia tomada"* | D2: la marca del estudiante en el roster; A5: la lectura en *Lecturas en vivo* |
| 5 | Tarjeta bloqueada (amarilla) | LED rojo, *"Tarjeta inactiva"* | A5: lectura *Rechazada* con ese mensaje |
| 6 | Interruptor offline encendido, dos lecturas, interruptor apagado | *"Guardado sin conexion"* | A5: las dos lecturas aparecen después con **Guardada sin conexión** y su hora original |
| 7 | Plan B si Wokwi o la red fallan | | A5: **Pasar tarjeta** con los accesos rápidos de la demo (`POST /iot/readers/{id}/taps`) |

Otros lectores para el resto de la historia: `RDR-T-001` / `RDR-T-002` entrada y `RDR-T-003` salida del campus (jornadas del personal), `RDR-D-001` a `RDR-D-006` puertas de laboratorios y áreas restringidas, y `RDR-K-003` en el cubículo `CUB-L01` (reservas).

**Plan B y saltos de reloj.** Solo el lector de Wokwi envía heartbeats. Tras mover el reloj más de unos minutos, los demás lectores quedan *Sin conexión* y responden *"Lector fuera de servicio"* (un lector que acaba de recibir una lectura simulada sigue activo). Antes de pasar una tarjeta en otro lector después de un salto:

1. A4 → abrir el lector → **Desactivar** → **Activar**. El backend lo deja *Activo* con la última conexión en la hora del campus (el reloj simulado no avanza solo, así que sigue activo).
2. Si quieres limpiar las alertas, marca sus incidencias *Sin conexión* como resueltas.

Ensayo hecho contra Azure (30/11/2026) con las rutas del simulador: pasos 1 a 5 y la salida del docente (*"Salida registrada · Duración 1 h 20 min"*, sesión *Finalizada* con 17 ausentes, 1 justificado, 1 tarde y 1 presente) funcionan; la salida del trabajador a las 15:00 en `RDR-T-003` y el acceso denegado en `RDR-D-003` respondieron *"Lector fuera de servicio"* por el salto de reloj, y se resuelven con el paso anterior. El paso 6 (Wokwi sin conexión) queda para el ensayo con el proyecto de Wokwi.

---

## 8. Pendientes para el backend

Cosas que la web necesita y la API no ofrece (o no responde como dice el contrato). No se simulan en el frontend:

1. **`GET /work-shifts?date=yyyy-MM-dd` responde 500.** En A10 el filtro de fecha empieza vacío; si se usa, se muestra el error del servidor.
2. **Errores sin `code`:** `POST /spaces` con el cuerpo incompleto y `PUT /credentials/{id}/permissions/{spaceId}` con un efecto inválido responden `400` sin `code` ni `fields` (el contrato dice `VALIDATION_FAILED`). La web muestra *"La solicitud no es válida…"*.
3. **"Mi tarjeta" para el docente:** `/credentials` es solo del admin, así que el perfil (D5) muestra solo los datos de `GET /auth/me`.
4. **Presencias en el campus:** `GET /card-holders/ch-t0001/campus-presences` del 5 al 7 de octubre devuelve 0 estadías aunque T0001 tiene jornadas esos días (por confirmar con los datos de la semilla).
5. **CORS:** agregar el origen desplegado de la web a `CORS_ALLOWED_ORIGINS` antes de la exposición.
6. **Lectores sin dispositivo tras un salto de reloj:** quedan *OFFLINE* y abren incidencias. Para el plan B de la demo sirve desactivar y activar el lector (sección 7), pero convendría que el backend ofrezca algo para los lectores simulados (por ejemplo, que `PUT /simulation/clock` o una ruta de heartbeat de demo los mantenga activos).

Se quitaron de la web, por no existir en la API: el *health check* manual de lectores, la *falla de conexión simulada* y *reenviar lectura* del simulador.

---

## 9. Fuera de alcance

- Vistas propias de estudiantes y trabajadores (sus reservas, su asistencia, sus jornadas): el backend aún no tiene rutas para ellos.
- Gestión de usuarios (crear, suspender, cambiar contraseña): las cuentas demo vienen de la semilla del backend.
- TarjePAFI no es un LMS: no maneja notas, exámenes ni contenido de cursos.
