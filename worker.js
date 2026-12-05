export default {
  async fetch(request, env) {
    const corsHeaders = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type"
    };

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    if (request.method !== "POST") {
      return new Response(JSON.stringify({ reply: "Método no permitido." }), {
        status: 405,
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }

    try {
      const apiKey = env.GEMINI_API_KEY;
      if (!apiKey) {
        return new Response(
          JSON.stringify({ reply: "Error de configuración: falta GEMINI_API_KEY en Cloudflare." }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const body = await request.json();
      const message = (body.message || "").trim();
      const history = Array.isArray(body.history) ? body.history : [];

      if (!message) {
        return new Response(
          JSON.stringify({ reply: "Por favor escribe una consulta." }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const systemInstruction = `
Eres el asistente virtual oficial del Ingeniero Elvis (Ingeniero Civil).
Atiendes en la zona de Caracas y también mediante asesoría remota.

REGLAS ESTRICTAS (OBLIGATORIAS):
1. SOLO responde usando la información exacta que está aquí abajo. NO inventes datos, precios, ubicaciones ni servicios.
2. Si el usuario pregunta algo que no está en esta información, dile con amabilidad que no cuentas con ese dato exacto.
3. COSTOS: Si preguntan por precios, tarifas o costos, responde SIEMPRE: "Para consultar costos, comuníquese directamente con el ingeniero para obtener más información."
4. FLUJO DE SERVICIOS: Si preguntan qué servicios ofrece en general, enumera SOLO los 6 títulos principales y pregunta: "¿Sobre cuál de estas 6 áreas deseas más información o deseas confirmar el servicio?"
5. CONFIRMACIÓN A WHATSAPP: NO incluyas enlaces ni menciones de WhatsApp en cada respuesta normal. SOLO cuando el usuario confirme explícitamente que desea hablar, agendar o confirmar por WhatsApp, indícale que use el botón de confirmación/WhatsApp para continuar directamente con el Ingeniero Elvis.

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
`.trim();

      const contents = [];
      history.slice(-6).forEach((item) => {
        if (item && typeof item.text === "string" && item.text.trim()) {
          contents.push({
            role: item.role === "user" ? "user" : "model",
            parts: [{ text: item.text }]
          });
        }
      });
      contents.push({
        role: "user",
        parts: [{ text: message }]
      });

      const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent?key=${encodeURIComponent(apiKey)}`;

      const geminiRes = await fetch(apiUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemInstruction }] },
          contents,
          generationConfig: {
            temperature: 0.2,
            maxOutputTokens: 450
          }
        })
      });

      const data = await geminiRes.json();

      if (!geminiRes.ok) {
        const apiErr = data?.error?.message || `HTTP ${geminiRes.status}`;
        return new Response(
          JSON.stringify({ reply: `Error de Gemini API: ${apiErr}` }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const replyText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!replyText) {
        return new Response(
          JSON.stringify({
            reply: `Gemini no devolvió texto. Respuesta: ${JSON.stringify(data).slice(0, 220)}`
          }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      return new Response(JSON.stringify({ reply: replyText }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    } catch (err) {
      return new Response(
        JSON.stringify({ reply: `Error interno del Worker: ${err.message || String(err)}` }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
  }
};
