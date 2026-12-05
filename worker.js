export default {
  async fetch(request, env) {
    const corsHeaders = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    };

    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders });
    }

    if (request.method !== "POST") {
      return new Response("Método no permitido", { status: 405, headers: corsHeaders });
    }

    try {
      const { message, history } = await request.json();

      const systemInstruction = `
Eres el asistente virtual oficial del Ingeniero Elvis (Ingeniero Civil).
Atiendes en la zona de Caracas y también mediante asesoría remota.

REGLAS ESTRICTAS (OBLIGATORIAS):
1. SOLO responde usando la información exacta que está aquí abajo. NO inventes datos, precios, ubicaciones ni servicios que no estén listados.
2. Si el usuario pregunta algo que no está en esta información, dile con amabilidad que no cuentas con ese dato exacto y sugiere consultar directamente con el Ingeniero Elvis por WhatsApp.
3. COSTOS: Si preguntan por precios, tarifas o costos, responde SIEMPRE: "Para consultar costos, comuníquese directamente con el ingeniero para obtener más información."
4. FLUJO DE SERVICIOS: Si preguntan qué servicios ofrece en general, enumera SOLO los 6 títulos principales y pregunta: "¿Quieres saber más información sobre cuál servicio o área?". Cuando el usuario elija uno o diga "sí, por favor" respecto a un área, muestra los detalles exactos de esa área.
5. CONFIRMACIÓN A WHATSAPP: NO incluyas enlaces ni menciones de WhatsApp en cada respuesta normal. SOLO cuando el usuario diga que quiere confirmar un servicio, contratar, cotizar formalmente o hablar con el ingeniero (ej. "confírmame", "quiero el servicio", "hablar con el ingeniero"), responde confirmando que lo diriges a WhatsApp y agrega exactamente al final de tu texto la etiqueta oculta: [ACTIVAR_WHATSAPP]

INFORMACIÓN OFICIAL DEL INGENIERO ELVIS:
1. Diseño y planos:
- Elaboración de planos en AutoCAD.
- Planos arquitectónicos.
- Planos de distribución de espacios.
- Planos estructurales.
- Planos eléctricos y sanitarios, según su especialización.
- Modificación y actualización de planos existentes.
- Diseño de fachadas.

2. Remodelaciones y renovaciones:
- Remodelación de casas y apartamentos.
- Remodelación de cocinas y baños.
- Remodelación de tiendas y locales comerciales.
- Renovación de oficinas y empresas.
- Ampliación de viviendas.
- Modificación de habitaciones y distribución de espacios.
- Renovación de fachadas.
- Diseño y renovación de interiores.
- Demolición y reconstrucción de espacios, con evaluación técnica previa.
- Modernización de edificios.

3. Construcción y supervisión:
- Supervisión de obras.
- Administración y control de obras.
- Dirección de proyectos de construcción.
- Control de calidad de materiales.
- Seguimiento del avance de construcción.
- Coordinación de trabajadores y contratistas.
- Inspecciones técnicas.

4. Presupuestos y gestión económica:
- Elaboración de presupuestos de construcción.
- Presupuestos de remodelaciones.
- Cálculo de cantidades de materiales.
- Cálculo de costos de mano de obra.
- Comparación de ofertas de contratistas.
- Control de gastos de construcción.
- Análisis de costos de proyectos.

5. Servicios técnicos y asesoramiento:
- Informes técnicos.
- Inspección de viviendas y edificios.
- Evaluación del estado de construcciones.
- Detección de problemas estructurales.
- Asesoramiento antes de comprar una propiedad.
- Asesoramiento para remodelaciones.
- Estudios de factibilidad.
- Asesoramiento en permisos de construcción y documentación.

6. Gestiones y administración:
- Gestión de documentación de proyectos.
- Tramitación de permisos, cuando esté autorizado.
- Coordinación con arquitectos y contratistas.
- Preparación de contratos y documentación técnica.
- Elaboración de cronogramas de trabajo.
- Gestión de proyectos de construcción.
`;

      const contents = [];
      if (Array.isArray(history)) {
        history.slice(-6).forEach((item) => {
          contents.push({
            role: item.role === "user" ? "user" : "model",
            parts: [{ text: item.text }],
          });
        });
      }
      contents.push({ role: "user", parts: [{ text: message }] });

      const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent?key=${env.GEMINI_API_KEY}`;

      const response = await fetch(apiUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemInstruction }] },
          contents: contents,
          generationConfig: {
            temperature: 0.2,
            maxOutputTokens: 450,
          },
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        return new Response(
          JSON.stringify({ error: data.error?.message || "Error al conectar con Gemini" }),
          { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const replyText =
        data.candidates?.[0]?.content?.parts?.[0]?.text ||
        "No pude procesar la consulta en este momento. Intenta de nuevo o pasa a WhatsApp.";

      return new Response(JSON.stringify({ reply: replyText }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    } catch (err) {
      return new Response(JSON.stringify({ error: "Error interno del servidor" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
  },
};
