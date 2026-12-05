# Concept2 Logbook

## Presentación

El [Logbook de Concept2](https://log.concept2.com) guarda todas las sesiones de su RowErg, SkiErg y BikeErg: ErgData, la memoria USB del PM5 o la web las envían allí. Esta integración lo lee con la API oficial del Logbook y lleva a Gladys:

- la **última sesión**: distancia, tiempo, ritmo, calorías, frecuencia cardiaca, ritmo de palada y máquina;
- sus **metros** del día, la semana, el mes, la temporada (de mayo a abril) y desde el principio;
- sus **marcas personales** en las pruebas estándar de las clasificaciones Concept2 (500 m, 2000 m, 5000 m, 30 min…);
- los **retos Concept2** abiertos y próximos (Holiday Challenge, Global Marathon…).

Gladys solo lee su Logbook: nunca añade, cambia ni borra una sesión.

![Los widgets Último entreno, Totales, Marcas personales y Retos Concept2, con un Logbook inventado (ilustración generada, no una captura de pantalla)](https://raw.githubusercontent.com/William-De71/gladys-concept2-logbook/main/docs/assets/widgets.es.png)

## Requisitos

- Gladys Assistant 5.3.0 o posterior.
- Una cuenta gratuita del Logbook de Concept2 (la de ErgData), con sus sesiones.
- Acceso a Internet desde Gladys.
- Uno de estos dos accesos:
  - **un token personal** (lo más sencillo, recomendado por Concept2 para uso personal): inicie sesión en [log.concept2.com](https://log.concept2.com), abra **Edit Profile > Applications**, genere un token para «Concept2 Logbook API integration» y cópielo;
  - **su propio cliente OAuth**: en el portal de claves de API de [log.concept2.com/developers](https://log.concept2.com/developers/documentation/), cree un cliente con los permisos `user:read` y `results:read` y la URL de redirección `https://my.gladysassistant.com/redirect/oauth`. Leer datos no requiere aprobación de Concept2.

## Configuración

1. Instale la integración desde **Integraciones** (Concept2 Logbook).
2. Pegue su **token personal** y guarde. O introduzca el **Client ID** y el **Client Secret** de su cliente OAuth, guarde, pulse **Conectar con Concept2** y acepte.
3. El estado muestra «Conectado al Logbook de Concept2 (su nombre)».
4. En la pestaña **Descubrir**, añada el dispositivo «Concept2 <nombre>».

| Campo                | Por defecto     | Función                                                               |
| -------------------- | --------------- | --------------------------------------------------------------------- |
| Token personal       |                 | El token de su Logbook. Si está definido, no se usa el cliente OAuth. |
| Client ID / Secret   |                 | Su propio cliente OAuth, y luego el botón de conexión.                |
| Intervalo de lectura | Cada 30 minutos | Con qué frecuencia Gladys pide las nuevas sesiones (15, 30 o 60 min). |
| Idioma de los textos | Automático      | Nombres del dispositivo y funciones, máquinas, escenas y estado.      |

Cada lectura es una sola solicitud de lo que cambió desde la anterior; todo el Logbook se vuelve a leer una vez al día, para ver las sesiones borradas. Los retos públicos se leen cada seis horas. El token o el cliente se quedan en Gladys; solo su nombre y sus resultados se guardan, en los datos de la integración.

## Uso

### Dispositivos

Un dispositivo por Logbook, «Concept2 <nombre>», de solo lectura:

- **Última sesión**: distancia (m), tiempo (min), ritmo (segundos por 500 m, por 1000 m en BikeErg), calorías (kcal), frecuencia cardiaca media (ppm), ritmo de palada (paladas o rpm por minuto), máquina.
- **Metros hoy** (m), **distancia de la semana, del mes, de la temporada y total** (km), **sesiones de la semana**.

Un valor que la sesión no tiene (sin banda de pulso, una entrada web) no se publica. Las semanas empiezan el lunes, en la zona horaria de Gladys.

### Escenas

Disparadores:

- **Concept2: sesión registrada**: una nueva sesión llegó al Logbook. Filtro: máquina. Variables: distancia, tiempo, ritmo, calorías, frecuencia cardiaca, ritmo de palada, factor de arrastre, prueba estándar, resumen.
- **Concept2: marca personal**: la nueva sesión es su mejor marca en una prueba estándar (2000 m, 30 min… de una vez, como en las clasificaciones Concept2) en esa máquina, o la primera. Filtros: máquina, prueba. Variables: tiempo, marca anterior, mejora, resumen.
- **Concept2: hito alcanzado**: sus metros totales superaron otro millón, o los de la temporada otros 100 000. Filtro: total o temporada.
- **Concept2: reto iniciado**: comenzó un nuevo reto Concept2 (sin cuenta).

La primera lectura sirve de referencia: ningún disparador repite su historial, y una sesión de más de dos días no se anuncia.

Acción **Concept2: leer el resumen del Logbook**: la última sesión, los metros del día, la semana, el mes, la temporada y en total, su mejor 2000 m en RowErg y una frase de resumen, desde la memoria, sin solicitud.

Ejemplos:

- «Sesión registrada», RowErg → apagar el ventilador del salón y enviar «{{triggerEvent.data.summary}}».
- «Marca personal», prueba 2000 m → reproducir una fanfarria en el altavoz.
- «Hito alcanzado», total → notificar «{{triggerEvent.data.summary}}».

### Widgets

- **Último entreno**: seis mosaicos (distancia, tiempo, ritmo, ritmo de palada, frecuencia cardiaca, calorías), la semana en curso y un botón **Sincronizar**.
- **Totales Concept2**: los kilómetros de las últimas doce semanas en barras y los totales de la semana, el mes, la temporada y acumulado (ajuste: máquina).
- **Marcas personales**: su mejor marca en cada prueba estándar de una máquina (ajuste: RowErg, SkiErg o BikeErg).
- **Retos Concept2**: los retos abiertos y los que empiezan en 30 días, con su enlace.

## Solución de problemas

- **«Pegue un token personal de su Logbook, o introduzca su cliente OAuth»**: aún no hay nada definido; vea Requisitos.
- **«Concept2 ha rechazado el token personal»**: el token se revocó o se copió mal. Genere uno nuevo en el Logbook y péguelo.
- **«Concept2 ha rechazado la conexión»** (OAuth): pulse de nuevo **Conectar con Concept2**. Compruebe que la URL de redirección de su cliente es exactamente `https://my.gladysassistant.com/redirect/oauth`.
- **Falta una sesión**: llega en la siguiente lectura (como mucho el intervalo elegido). Pulse **Sincronizar** en el widget o en la configuración.
- **Sin marca en una prueba**: solo cuentan las pruebas de una vez con distancia o tiempo exactos, como en las clasificaciones Concept2 (un 2000 m programado en el monitor, no un Just Row de 2000 m).
- **Diagnóstico** (pantalla de configuración) escribe un resumen anonimizado en la pestaña **Registros**, para adjuntarlo a un informe de error. En modo desarrollador, `DEBUG=gladys-integration-sdk` añade los registros del SDK.
