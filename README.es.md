# Gladys Concept2 Logbook

[English](README.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · **Español**

[![Licencia: Apache-2.0](https://img.shields.io/badge/licencia-Apache--2.0-blue.svg)](LICENSE)
[![Última versión](https://img.shields.io/github/v/release/William-De71/gladys-concept2-logbook?sort=semver)](https://github.com/William-De71/gladys-concept2-logbook/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/William-De71/gladys-concept2-logbook/release.yml?branch=main&label=CI)](https://github.com/William-De71/gladys-concept2-logbook/actions/workflows/release.yml)
[![Gladys](https://img.shields.io/badge/Gladys-%E2%89%A5%205.3.0-2f6fb5)](https://gladysassistant.com)

![Concept2 Logbook para Gladys Assistant](cover.jpg)

Una integración externa para [Gladys Assistant](https://gladysassistant.com) que lleva su [Logbook de Concept2](https://log.concept2.com) a Gladys: cada sesión de RowErg, SkiErg y BikeErg, sus metros de la semana y la temporada, sus marcas personales y los retos Concept2. Lee la API oficial del Logbook con un token personal o su propio cliente OAuth.

Documentación de usuario: [English](docs/en.md) · [Français](docs/fr.md) · [Deutsch](docs/de.md) · [Español](docs/es.md).

## Funciones

- Un **dispositivo por Logbook**: la última sesión (distancia, tiempo, ritmo, calorías, frecuencia cardiaca, ritmo de palada, máquina) y los metros del día, la semana, el mes, la temporada y desde el principio.
- **4 disparadores de escena**: sesión registrada, marca personal en una prueba estándar (2000 m, 30 min…), hito (cada millón de metros totales, cada 100 000 m de la temporada), reto Concept2 iniciado.
- **1 acción de escena**: el resumen del Logbook, leído de la memoria.
- **4 widgets**: último entreno (con un botón de sincronización), doce semanas de totales, marcas personales, retos Concept2.
- Cuidadoso con el Logbook: una solicitud por lectura de lo que cambió, todo el Logbook una vez al día; inglés, francés, alemán y español en todas partes.

Sin relación con Concept2. Gladys solo lee el Logbook: nunca escribe una sesión.

![Los widgets Último entreno, Totales, Marcas personales y Retos Concept2 (ilustración generada, no una captura de pantalla)](docs/assets/widgets.es.png)

## Funcionamiento

![Arquitectura (ilustración)](docs/assets/architecture.svg)

```mermaid
flowchart LR
  G[Gladys<br/>dispositivos, escenas, widgets] <-- "REST + WebSocket<br/>/api/integration/v1/*" --> I[gladys-concept2-logbook<br/>contenedor Docker]
  I -- "HTTPS, token Bearer" --> C[API del Logbook de Concept2 v1<br/>resultados, usuario, retos]
  E[RowErg / SkiErg / BikeErg<br/>ErgData, memoria USB] --> C
```

```mermaid
sequenceDiagram
  participant U as Usuario
  participant G as Gladys
  participant I as Integración
  participant C as Logbook de Concept2
  U->>G: pega el token personal, guarda
  G->>I: configuración
  I->>C: /api/users/me, luego todos los resultados (páginas de 250)
  I->>G: dispositivo descubierto «Concept2 Marie»
  U->>G: añade el dispositivo (pestaña Descubrir)
  G->>I: dispositivo creado
  I->>G: estados (última sesión, metros)
  Note over U,C: una sesión en el RowErg, ErgData la sube
  I->>C: resultados updated_after la última lectura
  I->>G: eventos «Sesión registrada», «Marca personal»
```

La integración lee el Logbook con su propio temporizador (cada 15, 30 o 60 minutos): `GET /api/users/me/results?updated_after=…` devuelve solo lo que cambió. Una vez al día vuelve a leer todas las páginas, la única forma de ver una sesión borrada. Los totales, marcas e hitos se calculan con los resultados guardados en `/data`. Los widgets y la acción de escena no cuestan ninguna solicitud. Los retos públicos (`/api/challenges/current` y `/upcoming/30`) se leen cada seis horas, incluso sin cuenta.

### Transporte

Solo nube: la integración contacta con `log.concept2.com` y nada más, con su token en la cabecera `Authorization`. El catálogo muestra la insignia «nube». Sus resultados vienen de Concept2; nada de Gladys se envía allí.

## Dispositivos y funciones

| Función                       | Categoría / tipo                  | Valores                                              |
| ----------------------------- | --------------------------------- | ---------------------------------------------------- |
| Distancia de la última sesión | `distance-sensor` / `decimal`, m  | metros de trabajo                                    |
| Duración de la última sesión  | `duration` / `decimal`, minutos   | tiempo de trabajo                                    |
| Ritmo de la última sesión     | `duration` / `decimal`, segundos  | por 500 m (por 1000 m en BikeErg)                    |
| Calorías, frecuencia cardiaca | `counter-sensor` / `integer`      | kcal, ppm media                                      |
| Ritmo de palada               | `counter-sensor` / `integer`      | paladas por minuto (rpm en BikeErg)                  |
| Máquina                       | `text` / `text`                   | RowErg, SkiErg, BikeErg…                             |
| Metros hoy                    | `distance-sensor` / `decimal`, m  | desde medianoche (zona horaria de Gladys)            |
| Semana, mes, temporada, total | `distance-sensor` / `decimal`, km | semanas ISO, temporadas del 1 de mayo al 30 de abril |
| Sesiones de la semana         | `counter-sensor` / `integer`      | desde el lunes                                       |

## Disparadores, acciones de escena y widgets

| Tipo       | Clave               | Uso                                                                         |
| ---------- | ------------------- | --------------------------------------------------------------------------- |
| Disparador | `workout_logged`    | Una nueva sesión llegó al Logbook (filtro: máquina)                         |
| Disparador | `personal_best`     | Mejor marca en una prueba estándar, o la primera (filtros: máquina, prueba) |
| Disparador | `milestone_reached` | Otro millón de metros totales, o 100 000 m de la temporada                  |
| Disparador | `challenge_started` | Comenzó un nuevo reto Concept2                                              |
| Acción     | `get_summary`       | Última sesión, totales, mejor 2000 m en RowErg, resumen                     |
| Widget     | `last_workout`      | Seis mosaicos, la semana en curso, un botón de sincronización               |
| Widget     | `totals`            | Doce semanas de kilómetros y los totales (ajuste: máquina)                  |
| Widget     | `records`           | Las marcas personales de una máquina                                        |
| Widget     | `challenges`        | Los retos abiertos y los de los próximos 30 días                            |

Ejemplos:

- Sesión registrada en el RowErg → apagar el ventilador y enviar `{{triggerEvent.data.summary}}`.
- Marca personal en 2000 m → una fanfarria en el altavoz.
- Hito alcanzado (total) → una notificación a la familia.

## Requisitos

- Gladys Assistant **5.3.0** o posterior (palabras clave del catálogo, widgets y escenas de las integraciones externas). Las instancias más antiguas no pueden instalarla.
- Una cuenta gratuita del Logbook de Concept2, y un token personal (Edit Profile > Applications) o su propio cliente OAuth (portal de claves de API, permisos `user:read,results:read`).
- Acceso a Internet desde Gladys.

## Instalación

- **Desde la tienda**: Integraciones → buscar «Concept2» → Instalar.
- **Desde la URL del repositorio**: Integraciones → Instalar una integración → `https://github.com/William-De71/gladys-concept2-logbook`.
- **Modo desarrollador**: vea la documentación de Gladys sobre integraciones externas, y [Desarrollo](#desarrollo).

## Configuración

| Campo                | Descripción                                                        |
| -------------------- | ------------------------------------------------------------------ |
| Token personal       | El token de su Logbook (secreto); tiene prioridad si está definido |
| Client ID / Secret   | Su propio cliente OAuth, y luego **Conectar con Concept2**         |
| Intervalo de lectura | 15, 30 (por defecto) o 60 minutos                                  |
| Idioma de los textos | Nombres del dispositivo y funciones, máquinas, escenas y estado    |

Acciones: **Sincronizar ahora**, **Diagnóstico** (un resumen anonimizado en los registros), **Desvincular la cuenta OAuth**.

## Uso

1. Pegue el token (o conecte su cliente OAuth) y guarde.
2. En la pestaña **Descubrir**, añada el dispositivo «Concept2 …».
3. Añada los widgets a un panel y cree escenas con los disparadores y la acción. Los detalles están en la [documentación](docs/es.md).

## Desarrollo

```bash
npm install
npm test                       # node --test, sin red (formato de respuesta documentado)
npm run lint && npm run format:check
npx github:GladysAssistant/integration-store . --skip-image-check
scripts/build-cover.sh         # cover.jpg desde docs/assets/cover.svg
docs/illustrations/render.sh   # docs/assets/widgets.<idioma>.png
node .github/scripts/release.mjs next
```

En local, el SDK lee `GLADYS_HOST_API_URL`, `GLADYS_INTEGRATION_TOKEN` y `GLADYS_INTEGRATION_SELECTOR`, y `TZ` fija la zona horaria de los días y las semanas; `DEBUG=gladys-integration-sdk` muestra los registros del SDK. Las reglas del proyecto están en [CLAUDE.md](CLAUDE.md).

## Proceso de publicación

![Pipeline de publicación (ilustración)](docs/assets/release-pipeline.svg)

Cada fusión en `main` lanza la CI y luego calcula la versión a partir de los [Conventional Commits](https://www.conventionalcommits.org/) desde la última etiqueta: `feat` → menor, `fix` / `perf` → parche, `!` o `BREAKING CHANGE` → mayor (una menor antes de 1.0.0); `docs`, `chore`, `ci`, `test`, `style`, `refactor`, `build` solos no publican nada. Se genera la sección del changelog, se sube la etiqueta, se construye la imagen multiarquitectura, luego `main` recibe el commit de publicación, se crea la GitHub Release y un último trabajo comprueba la imagen pública, el validador de la tienda y el topic.

- El título de la pull request se convierte en el commit squash y luego en la línea del changelog: escríbalo en inglés, para el usuario. No edite nunca `CHANGELOG.md` a mano.
- La 1.0.0 es una decisión: Actions → Release → Run workflow con `release-as: 1.0.0`. `dry-run` muestra la versión y las notas sin publicar nada.
- **Rama protegida**: los rulesets exigen una pull request en `main` y bloquean las etiquetas `v*`; solo el mantenedor y las deploy keys pasan. La publicación sube con la deploy key del entorno `release` (secreto `RELEASE_DEPLOY_KEY`, solo `main`): una ejecución desde otra rama nunca la obtiene. `build.yml` y `github-release.yml` no se inician con una etiqueta: la publicación los llama, o lánzelos a mano (Actions → Run workflow, con `version` para la imagen) para terminar una publicación.

## Solución de problemas

Vea la [documentación](docs/es.md#solución-de-problemas): nada definido, un token rechazado, la URL de redirección OAuth, una sesión que falta, una prueba sin marca.

## Contribuir

Issues y pull requests bienvenidas. Ejecute `npm run format:check && npm run lint && npm test` antes de abrir una pull request, y no cambie nunca una clave guardada (identificadores externos, claves de disparadores y acciones: vea [CLAUDE.md](CLAUDE.md)).

## Seguridad

Vea [SECURITY.md](SECURITY.md): informe de las vulnerabilidades en privado. El token y el secreto del cliente son secretos de la configuración, enviados solo a `log.concept2.com`, nunca registrados; la integración solo guarda su nombre y sus resultados, y funciona sin derechos de root en su contenedor.

## Capturas por venir

Capturas reales del dispositivo en Gladys (pestaña Descubrir, página del dispositivo) sustituirán a las ilustraciones generadas cuando la integración funcione en una instancia real con un Logbook real.

## Licencia

[Apache-2.0](LICENSE). Datos: la API del Logbook de Concept2, con el token de cada usuario: vea [NOTICE](NOTICE). Concept2, RowErg, SkiErg, BikeErg y Logbook son marcas de Concept2, Inc. Sin relación con Concept2.
