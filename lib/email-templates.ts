export function getEmailTemplate(params: {
  candidateName: string;
  newStage: string;
  vacancyTitle: string;
  companyName: string;
  recruiterName: string;
  scheduledAt?: string | null;
  meetingLink?: string | null;
  candidateEmail?: string | null;
  bookingUrl?: string | null;
}) {
  const { candidateName, newStage, vacancyTitle, companyName, recruiterName, scheduledAt, meetingLink, candidateEmail, bookingUrl } = params;

  let subject = "";
  let preheader = "";
  let title = "";
  let messageHtml = "";
  let actionButton = "";

  // Set color accent based on stage to follow app aesthetics (indigo, violet, emerald, amber, zinc)
  let accentColor = "#4f46e5"; // Indigo default

  switch (newStage) {
    case "Nuevo":
      subject = `Recibimos tu postulación para ${vacancyTitle}`;
      preheader = `Tu postulación ha sido registrada con éxito.`;
      title = "¡Postulación Recibida!";
      messageHtml = `
        <p style="margin: 0 0 16px 0;">Gracias por postularte a la posición de <strong>${vacancyTitle}</strong> en <strong>${companyName}</strong>.</p>
        <p style="margin: 0 0 16px 0;">Hemos registrado tu currículum en nuestra plataforma de selección. Nuestro equipo de adquisición de talento revisará tus habilidades y experiencia en relación con los requisitos del puesto.</p>
        <p style="margin: 0;">Te mantendremos informado sobre el estado de tu postulación a medida que avance el proceso.</p>
      `;
      break;

    case "Revisión":
      subject = `Tu perfil para ${vacancyTitle} está en revisión`;
      preheader = `Estamos revisando detalladamente tu perfil.`;
      title = "Perfil en Revisión";
      messageHtml = `
        <p style="margin: 0 0 16px 0;">Te informamos que tu perfil para la vacante de <strong>${vacancyTitle}</strong> en <strong>${companyName}</strong> ha avanzado a la etapa de <strong>Revisión Detallada</strong>.</p>
        <p style="margin: 0 0 16px 0;">Nuestros reclutadores están analizando detenidamente tu experiencia y las respuestas de tu CV. Si encontramos una buena alineación con el perfil buscado, nos pondremos en contacto contigo para coordinar los siguientes pasos.</p>
        <p style="margin: 0;">Agradecemos enormemente tu paciencia mientras evaluamos a todos los candidatos.</p>
      `;
      accentColor = "#0284c7"; // Sky Blue
      break;

    case "Entrevista":
      subject = `¡Queremos entrevistarte para la vacante de ${vacancyTitle}!`;
      preheader = `Has sido seleccionado para la etapa de entrevistas.`;
      title = "Invitación a Entrevista";
      accentColor = "#8b5cf6"; // Purple
      
      let detailsHtml = "";
      if (scheduledAt) {
        const dateStr = new Date(scheduledAt).toLocaleString("es-ES", {
          weekday: 'long',
          year: 'numeric',
          month: 'long',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        });
        detailsHtml = `
          <div style="background-color: #f5f3ff; border: 1px solid #ddd6fe; border-radius: 8px; padding: 16px; margin: 20px 0; font-size: 14px;">
            <p style="margin: 0 0 8px 0; color: #4338ca; font-weight: bold;">Detalles de la Cita:</p>
            <p style="margin: 0 0 6px 0; color: #1e1b4b;"><strong>Fecha y Hora:</strong> ${dateStr}</p>
            ${meetingLink ? `<p style="margin: 0; color: #1e1b4b;"><strong>Plataforma/Enlace:</strong> <a href="${meetingLink}" target="_blank" style="color: #6d28d9; text-decoration: underline; font-weight: bold;">Unirse a la Reunión</a></p>` : ""}
          </div>
        `;
      } else if (bookingUrl) {
        detailsHtml = `
          <p style="margin: 20px 0 16px 0;">Por favor, selecciona la fecha y hora que mejor te convenga para nuestra entrevista haciendo clic en el siguiente botón:</p>
        `;
        
        const cleanUrl = bookingUrl.includes("?") ? `${bookingUrl}&` : `${bookingUrl}?`;
        const personalizedUrl = `${cleanUrl}name=${encodeURIComponent(candidateName)}&email=${encodeURIComponent(candidateEmail || "")}`;
        actionButton = `
          <div style="text-align: center; margin: 24px 0 12px 0;">
            <a href="${personalizedUrl}" target="_blank" style="background-color: #8b5cf6; color: #ffffff; text-decoration: none; padding: 12px 24px; border-radius: 8px; font-weight: bold; display: inline-block; box-shadow: 0 4px 6px -1px rgba(139, 92, 246, 0.2);">Programar mi Entrevista</a>
          </div>
        `;
      } else {
        detailsHtml = `
          <p style="margin: 20px 0 16px 0;">En breve nos comunicaremos contigo para agendar el día y la hora de nuestro encuentro.</p>
        `;
      }

      messageHtml = `
        <p style="margin: 0 0 16px 0;">¡Buenas noticias! Tras evaluar tu perfil, nos gustaría invitarte a una entrevista para conversar más a fondo sobre la vacante de <strong>${vacancyTitle}</strong> en <strong>${companyName}</strong>.</p>
        <p style="margin: 0 0 16px 0;">Esta será una excelente oportunidad para conocernos, presentarte nuestro proyecto y responder cualquier pregunta que tengas.</p>
        ${detailsHtml}
      `;

      if (scheduledAt && meetingLink) {
        actionButton = `
          <div style="text-align: center; margin: 24px 0 12px 0;">
            <a href="${meetingLink}" target="_blank" style="background-color: #8b5cf6; color: #ffffff; text-decoration: none; padding: 12px 24px; border-radius: 8px; font-weight: bold; display: inline-block; box-shadow: 0 4px 6px -1px rgba(139, 92, 246, 0.2);">Unirse a la Entrevista</a>
          </div>
        `;
      }
      break;

    case "Prueba Técnica":
      subject = `Prueba técnica para la vacante de ${vacancyTitle}`;
      preheader = `Tu perfil ha avanzado a la fase técnica.`;
      title = "Evaluación Técnica";
      accentColor = "#f59e0b"; // Amber/Orange
      messageHtml = `
        <p style="margin: 0 0 16px 0;">Tu postulación para <strong>${vacancyTitle}</strong> en <strong>${companyName}</strong> ha avanzado a la etapa de <strong>Prueba Técnica</strong>.</p>
        <p style="margin: 0 0 16px 0;">Esta fase es crucial para comprender tus habilidades prácticas y resolver desafíos alineados con el día a día de la posición. Pronto recibirás un correo con las instrucciones y el acceso a la plataforma de pruebas o el repositorio correspondiente.</p>
        <p style="margin: 0;">¡Te deseamos el mayor de los éxitos en este desafío!</p>
      `;
      break;

    case "Ofertado":
      subject = `¡Propuesta de oferta para la vacante de ${vacancyTitle}!`;
      preheader = `Queremos que te unas a nuestro equipo de trabajo.`;
      title = "Oferta de Empleo";
      accentColor = "#10b981"; // Emerald Green
      messageHtml = `
        <p style="margin: 0 0 16px 0;">¡Nos alegra muchísimo saludarte! En nombre de todo el equipo de <strong>${companyName}</strong>, queremos formalmente presentarte una <strong>oferta de empleo</strong> para la posición de <strong>${vacancyTitle}</strong>.</p>
        <p style="margin: 0 0 16px 0;">Quedamos sumamente impresionados con tu perfil, tus habilidades y la calidez humana demostrada durante todo el proceso de selección. Creemos que serás una pieza fundamental para alcanzar nuestros objetivos.</p>
        <p style="margin: 0;">En breve te enviaremos el documento oficial con todos los detalles económicos, beneficios y condiciones para tu revisión y firma.</p>
      `;
      break;

    case "Contratado":
      subject = `¡Bienvenido al equipo de ${companyName}!`;
      preheader = `Tu proceso ha concluido exitosamente.`;
      title = "¡Bienvenido al Equipo!";
      accentColor = "#059669"; // Deep Emerald Green
      messageHtml = `
        <p style="margin: 0 0 16px 0;">¡Es oficial! Tu proceso de contratación para la posición de <strong>${vacancyTitle}</strong> ha culminado con éxito total.</p>
        <p style="margin: 0 0 16px 0;">Queremos darte la más cálida y entusiasta bienvenida a <strong>${companyName}</strong>. Estamos listos y muy emocionados de tenerte a bordo y comenzar este gran camino juntos.</p>
        <p style="margin: 0;">Pronto nos pondremos en contacto contigo para coordinar los detalles de tu onboarding y primer día de labores.</p>
      `;
      break;

    case "Rechazado":
      subject = `Actualización sobre tu postulación para ${vacancyTitle}`;
      preheader = `Agradecemos enormemente tu tiempo e interés.`;
      title = "Agradecemos tu Postulación";
      accentColor = "#71717a"; // Zinc/Gray
      messageHtml = `
        <p style="margin: 0 0 16px 0;">Queremos agradecerte sinceramente el tiempo, esfuerzo y gran entusiasmo que has dedicado al postularte a la vacante de <strong>${vacancyTitle}</strong> en <strong>${companyName}</strong>.</p>
        <p style="margin: 0 0 16px 0;">Tras analizar minuciosamente todas las candidaturas y haber completado la ronda de evaluaciones, en esta ocasión hemos decidido continuar el proceso con postulantes cuyas habilidades técnicas o experiencia específica se ajustan de manera más estrecha con las necesidades actuales de la posición.</p>
        <p style="margin: 0 0 16px 0;">Ha sido un verdadero placer conocerte. Mantendremos tu información en nuestra base de talento interno para considerarte de forma prioritaria en futuras vacantes que se ajusten a tu perfil profesional.</p>
        <p style="margin: 0;">Te deseamos el mayor de los éxitos en tu carrera y proyectos futuros.</p>
      `;
      break;

    default:
      subject = `Actualización de estado en tu postulación para ${vacancyTitle}`;
      preheader = `Tu postulación se encuentra en una nueva etapa.`;
      title = "Actualización de Proceso";
      messageHtml = `
        <p style="margin: 0 0 16px 0;">Queremos informarte que tu postulación para <strong>${vacancyTitle}</strong> en <strong>${companyName}</strong> se encuentra actualmente en la etapa de <strong>${newStage}</strong>.</p>
        <p style="margin: 0;">Te mantendremos informado sobre cualquier actualización y próximos pasos en las siguientes etapas del proceso.</p>
      `;
      break;
  }

  // Complete HTML template
  const html = `
<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${subject}</title>
  <!--[if mso]>
  <noscript>
    <xml>
      <o:OfficeDocumentSettings>
        <o:AllowPNG/>
        <o:PixelsPerInch>96</o:PixelsPerInch>
      </o:OfficeDocumentSettings>
    </xml>
  </noscript>
  <![endif]-->
</head>
<body style="margin:0;padding:0;background-color:#f4f4f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#18181b;-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;">
  <div style="display:none;font-size:1px;color:#f4f4f5;line-height:1px;max-height:0px;max-width:0px;opacity:0;overflow:hidden;">
    ${preheader}
  </div>
  <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color:#f4f4f5;padding:40px 20px;">
    <tr>
      <td align="center">
        <table border="0" cellpadding="0" cellspacing="0" width="100%" style="max-width:600px;background-color:#ffffff;border-radius:20px;overflow:hidden;box-shadow:0 10px 15px -3px rgba(0,0,0,0.05),0 4px 6px -4px rgba(0,0,0,0.05);">
          <!-- Header -->
          <tr>
            <td style="padding:40px 40px 20px 40px;text-align:left;">
              <span style="font-size:10px;font-weight:900;letter-spacing:1.5px;color:#a1a1aa;text-transform:uppercase;display:block;margin-bottom:8px;">Hire-me &bull; Talent Hub</span>
              <span style="font-size:28px;font-weight:900;color:${accentColor};letter-spacing:-0.75px;margin:0;">Hire-me</span>
            </td>
          </tr>
          
          <!-- Colored Accent Line -->
          <tr>
            <td height="4" style="background-color:${accentColor};"></td>
          </tr>

          <!-- Main Content -->
          <tr>
            <td style="padding:40px 40px 30px 40px;">
              <h2 style="font-size:22px;font-weight:800;color:#18181b;letter-spacing:-0.5px;margin:0 0 24px 0;">${title}</h2>
              <p style="font-size:15px;line-height:1.6;color:#3f3f46;margin:0 0 20px 0;font-weight:500;">Hola, <strong>${candidateName}</strong>:</p>
              <div style="font-size:15px;line-height:1.6;color:#52525b;">
                ${messageHtml}
              </div>
              ${actionButton}
            </td>
          </tr>

          <!-- Divider -->
          <tr>
            <td style="padding:0 40px;">
              <hr style="border:0;border-top:1px solid #e4e4e7;margin:0;" />
            </td>
          </tr>

          <!-- Footer/Signature -->
          <tr>
            <td style="padding:30px 40px 40px 40px;text-align:left;">
              <p style="font-size:14px;color:#71717a;margin:0 0 4px 0;line-height:1.4;">Atentamente,</p>
              <p style="font-size:15px;font-weight:700;color:#18181b;margin:0 0 2px 0;line-height:1.4;">${recruiterName}</p>
              <p style="font-size:13px;color:#71717a;margin:0;font-weight:500;line-height:1.4;">${companyName}</p>
            </td>
          </tr>
        </table>

        <!-- Subfooter -->
        <table border="0" cellpadding="0" cellspacing="0" width="100%" style="max-width:600px;margin-top:24px;">
          <tr>
            <td style="text-align:center;padding:0 20px;">
              <p style="font-size:12px;color:#a1a1aa;margin:0;line-height:1.5;">Este es un correo automático enviado por la plataforma de selección inteligente <strong>Hire-me</strong>.</p>
              <p style="font-size:11px;color:#d4d4d8;margin:6px 0 0 0;">&copy; ${new Date().getFullYear()} ${companyName}. Todos los derechos reservados.</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `;

  return {
    subject,
    html,
  };
}
