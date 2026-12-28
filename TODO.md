# TODO · TechCRA

Análisis de `CRA_Operator.html` y tareas pendientes, ordenadas por prioridad.
Leyenda: 🔴 crítico · 🟠 importante · 🟡 mejora · ⚪ pendiente de conectar

---

## ✅ Resuelto

- Una señal más grave escala la alarma abierta; una menos grave se suma sin rebajarla (antes 1.1).
- Una señal nueva termina la suspensión y limpia sus datos (antes 1.2).
- Paso de aviso a policía con interlocutor y referencia; obligatorio para cerrar una alarma confirmada (antes 2.1).
- Alarma confirmada según los artículos 7 y 12 de la Orden INT/316/2011, y resultado de vídeo, audio telefónico y vigilante. **Reglas pendientes de validar con asesoría.**
- Patrón de acción distinto para intrusión, pánico, coacción, incendio y averías.
- Alarma manual, exportación CSV del registro y aviso sonoro.
- Pruebas de la lógica: `node --test`.

---

## 🔴 2. Cumplimiento normativo (revisar con asesoría legal)

> Referencias: Ley 5/2014, Reglamento (RD 2364/1994) y Orden INT/316/2011. Verificar los artículos exactos en el texto consolidado del BOE.

### 2.2 Libro-registro de alarmas
**Problema:** el registro de eventos está en memoria y es editable desde el código. Se exporta a CSV. No equivale a un libro-registro (el Reglamento exige un formato aprobado por el Ministerio, tratable e informatizable).
**Solución:** registro persistente, de solo añadir (append-only), con sello de tiempo, usuario y exportación (CSV/PDF). Añadir también libro-registro de contratos.

### 2.3 Datos de la instalación
**Problema:** el modelo de abonado no incluye certificado de instalación ni certificado de conexión a CRA.
**Solución:** añadir esos campos por sistema, con fecha de emisión, empresa instaladora y alertas de caducidad o falta de documento.

### 2.4 Mínimo de operadores
**Problema:** no hay control del mínimo de dos operadores en turno.
**Solución:** añadir un control de operadores en servicio.

### 2.5 Normas técnicas
**Pendiente:** definir qué normas UNE-EN aplican al software y a la transmisión (50131, 50136, 50518) y mapearlas a requisitos verificables.

---

## 🟠 3. Seguridad

### 3.1 Sin autenticación ni roles
**Problema:** el usuario «OP1» está fijo en el código.
**Solución:** login real, roles (operador, supervisor, técnico, admin) y registro de quién hace qué.

### 3.2 Credenciales de CCTV en el cliente
**Problema:** usuario y contraseña de grabadores están en el JavaScript, con botón «Ver».
**Solución:** guardarlas cifradas en el servidor, mostrarlas solo con permiso y registrar cada consulta (el log ya anota la consulta; falta control de acceso real).

### 3.3 Campos sin escapar en `innerHTML`
**Estado:** corregidos panel, comunicación, contactos y pasos del patrón; falta una revisión completa.
**Problema:** con datos reales y un backend, es un riesgo de XSS almacenado.
**Solución:** escapar siempre con `esc()`, o usar `textContent` y plantillas seguras. Añadir una Content-Security-Policy.

### 3.4 Datos personales
**Pendiente:** definir base legal, minimización, retención y acceso a datos de abonados y contactos (RGPD/LOPDGDD).

---

## 🟠 4. Arquitectura

### 4.1 Backend y persistencia
**Problema:** todo vive en memoria; al recargar se pierde.
**Solución:** API + base de datos (por ejemplo PostgreSQL), con eventos persistentes y transacciones.

### 4.2 Receptor de señales real
**Problema:** las señales se simulan con botones.
**Solución:** módulo receptor para protocolos reales (Contact ID, SIA DC-09 sobre IP, etc.), con supervisión de vías y alta disponibilidad (receptoras principal y respaldo).

### 4.3 Tiempo real
**Pendiente:** WebSocket o similar para sincronizar varios operadores y evitar que dos gestionen la misma alarma.

### 4.4 Código en un solo archivo
**Problema:** salvo la lógica de alarmas (`alarmas.js`), todo está en un HTML con estado global mutable y código muy compacto, difícil de mantener.
**Solución:** separar en módulos (datos, lógica de alarmas, vistas, diálogos, PBX) y valorar un framework o un sistema de build.

---

## 🟡 5. Calidad y pruebas

- Tests de interfaz para los flujos principales (tomar, gestionar y cerrar alarma).
- Linter y formateador.
- Datos de demo con fechas relativas (hoy están fijadas en 2026).
- Accesibilidad: revisar foco, contrastes y etiquetas.

---

## ⚪ 6. Funciones pendientes de conectar

- Telefonía PBX/SIP real (hoy simulada; sustituir por SIP.js o JsSIP).
- Canal inverso real a las centrales (armar, desarmar, estado).
- Visor de cámaras (el botón «Ver» está pendiente).
- Visor de planos con detectores y cámaras.
- Envío real de SMS al titular.
- «Informe del abonado» (hoy apunta al mismo informe que «Informe de alarma»).
- Imprimir ficha con formato propio.
- Facturación: cálculo ya existe, falta generar documento y exportar.

---

## 📄 7. Documentación y proyecto

- Mantener README y licencia coherentes (AGPL-3.0 ya reflejada).
- Añadir un archivo `SECURITY.md` con el canal de contacto.
- Documentar el modelo de datos y los estados de alarma.
- Cabeceras de copyright/AGPL en los archivos fuente.
- Si se ofrece como servicio en red, enlazar el código fuente (obligación AGPL, sección 13).
- Definir un `CHANGELOG.md` y versionado.

---

## Orden sugerido

1. Backend + persistencia + autenticación (4.1, 3.1).
2. Registro de eventos inmutable (2.2).
3. Receptor de protocolos reales (4.2).
4. Certificados por sistema (2.3).
5. Revisión normativa y de protección de datos con asesoría especializada.
