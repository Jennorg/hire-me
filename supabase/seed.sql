-- ##################################################################
-- HIRE-ME ATS: SEED DATA (v2 - Fixed UUIDs)
-- ##################################################################

-- 1. Insertar Reclutador de Prueba
-- NOTA: Para ver estos datos en la app, se recomienda cambiar este ID 
-- por tu UID real de Supabase Auth después de registrarte.
INSERT INTO recruiters (id, full_name, email, company_name)
VALUES 
('00000000-0000-0000-0000-000000000000', 'Usuario Demo', 'demo@hireme.com', 'Hire-Me Tech Solutions')
ON CONFLICT (email) DO NOTHING;

-- 2. Insertar Vacantes (Jobs)
-- Usamos los estados definidos en el jobSchema: Abierta, Cerrada, Borrador, Pausada
INSERT INTO jobs (id, recruiter_id, title, description, location, salary_range, status)
VALUES 
('11111111-1111-1111-1111-111111111111', '00000000-0000-0000-0000-000000000000', 'Senior Frontend Engineer', 'Buscamos un experto en React, Next.js y Tailwind CSS para liderar el desarrollo de nuestra plataforma core.', 'Remoto (LATAM)', '$4,000 - $6,000 USD', 'Abierta'),
('22222222-2222-2222-2222-222222222222', '00000000-0000-0000-0000-000000000000', 'Backend Developer (Node.js)', 'Responsable de escalar nuestras APIs y microservicios utilizando Node.js, TypeScript y PostgreSQL.', 'Remoto', '$3,500 - $5,500 USD', 'Abierta'),
('33333333-3333-3333-3333-333333333333', '00000000-0000-0000-0000-000000000000', 'Product Designer', 'Diseño de experiencias de usuario excepcionales y mantenimiento de nuestro Design System.', 'CDMX (Híbrido)', '$35,000 - $50,000 MXN', 'Pausada')
ON CONFLICT (id) DO NOTHING;

-- 3. Insertar Candidatos
-- Usamos los estados del candidateStatusSchema: Nuevo, Revisión, Entrevista, Prueba Técnica, Ofertado, Contratado, Rechazado
INSERT INTO candidates (id, job_id, name, email, role, status, notes)
VALUES
('ca111111-1111-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111', 'Alice Johnson', 'alice.j@example.com', 'Senior Frontend', 'Entrevista', 'Tiene mucha experiencia con micro-frontends.'),
('ca222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111', 'Bob Smith', 'bob.smith@example.com', 'Frontend Developer', 'Nuevo', 'Buen portafolio, pero le falta experiencia con testing.'),
('ca333333-3333-3333-3333-333333333333', '22222222-2222-2222-2222-222222222222', 'Charlie Brown', 'charlie.b@example.com', 'Backend Engineer', 'Revisión', 'Especialista en arquitecturas orientadas a eventos.'),
('ca444444-4444-4444-4444-444444444444', '22222222-2222-2222-2222-222222222222', 'Diana Prince', 'diana.p@example.com', 'Fullstack Dev', 'Contratado', 'Excelente resolución de problemas en el live coding.'),
('ca555555-5555-5555-5555-555555555555', '33333333-3333-3333-3333-333333333333', 'Ethan Hunt', 'ethan.h@example.com', 'UI Designer', 'Rechazado', 'Perfil demasiado junior para lo que buscamos actualmente.')
ON CONFLICT (id) DO NOTHING;

-- 4. Insights de IA (Datos semánticos de Gemini)
INSERT INTO ai_candidate_insights (candidate_id, summary, classification, risk_level, suggestions)
VALUES
('ca111111-1111-1111-1111-111111111111', 'Perfil técnico excepcional. Domina React y Next.js al 100%. Capacidad de liderazgo demostrada.', 'Senior', 'Low', '["Programar entrevista técnica final", "Discutir expectativas salariales"]'),
('ca333333-3333-3333-3333-333333333333', 'Sólidos conocimientos de Node.js. Buen manejo de bases de datos. Podría mejorar en Docker.', 'Semi-Senior', 'Medium', '["Evaluar conocimientos de infraestructura", "Asignar prueba técnica de arquitectura"]');

-- 5. Scores (Métricas numéricas)
INSERT INTO scores (candidate_id, metric_name, value)
VALUES
('ca111111-1111-1111-1111-111111111111', 'technical_fit', 95.0),
('ca111111-1111-1111-1111-111111111111', 'communication', 88.0),
('ca333333-3333-3333-3333-333333333333', 'technical_fit', 78.0),
('ca333333-3333-3333-3333-333333333333', 'culture_fit', 85.0);

-- 6. Entrevistas
INSERT INTO interviews (candidate_id, recruiter_id, scheduled_at, meeting_link, status)
VALUES
('ca111111-1111-1111-1111-111111111111', '00000000-0000-0000-0000-000000000000', NOW() + INTERVAL '1 day', 'https://meet.google.com/abc-defg-hij', 'scheduled'),
('ca333333-3333-3333-3333-333333333333', '00000000-0000-0000-0000-000000000000', NOW() + INTERVAL '2 days', 'https://zoom.us/j/123456789', 'scheduled');

-- ##################################################################
-- FIN DEL SEED
-- ##################################################################
