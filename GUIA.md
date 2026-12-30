# Puesta en marcha

## 1. Supabase (base de datos y cuentas)
1. Regístrate en supabase.com y pulsa **New project** (plan Free, región de Europa).
2. **SQL Editor** > New query > pega todo `supabase.sql` > **Run**.
3. **Authentication > Sign In / Providers > Email**: desactiva **Confirm email** y guarda.
4. Copia **Project URL** y la **Publishable key** (botón Connect o Settings > API Keys) en `src/config.js`.

## 2. EmailJS (correos)
1. Regístrate en emailjs.com. **Email Services > Add New Service > Gmail**, conecta tu Gmail y copia el **Service ID**.
2. **Email Templates > Create New Template**, plantilla del entrenador:
   - To Email: `rodrigoherpeg@gmail.com`
   - Subject: `Nueva reserva de {{jugador}}`
   - Content (editor de código): `<div style="white-space:pre-line">{{detalles}}</div>`
3. Segunda plantilla, la del jugador:
   - To Email: `{{to_email}}`
   - Subject: `Hemos recibido tu reserva`
   - Content: `<div style="white-space:pre-line">Queda pendiente de confirmación.
{{detalles}}</div>`
4. Copia los dos **Template ID** y, en **Account**, la **Public Key**, en `src/config.js`.

## 3. Publicar en Vercel
1. Regístrate en github.com, crea un repositorio y usa **uploading an existing file**: arrastra el contenido de la carpeta descomprimida (incluida la carpeta `src`).
2. Regístrate en vercel.com con GitHub > **Add New > Project** > elige el repositorio > **Deploy**.
3. El enlace que te da Vercel es el que compartes.

## 4. Hacerte entrenador
1. Entra en tu web y crea tu cuenta con tu correo.
2. En Supabase > SQL Editor ejecuta:

       insert into entrenadores select id from auth.users where email = 'rodrigoherpeg@gmail.com';

3. Sal y vuelve a entrar: verás el Panel.

## 5. Prueba
Crea otra cuenta con otro correo, haz una reserva y comprueba la tabla `reservas` y los dos correos.

## Ten en cuenta
- EmailJS Free: 200 envíos al mes (cada reserva gasta 2, unas 100 reservas).
- Supabase Free pausa el proyecto tras una semana con poca actividad; se reactiva desde su panel.
- Sin confirmación de correo, alguien podría registrarse con un correo ajeno. Para activarla necesitas un servidor SMTP propio.
- Cambiar el estado o cancelar no envía correo.
