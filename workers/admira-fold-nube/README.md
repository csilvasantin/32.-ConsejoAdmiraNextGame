# admira-fold-nube

Canal privado de cada Samsung Fold de Mix. Un Durable Object por dispositivo guarda solo el hash de sus credenciales, las órdenes, las confirmaciones y las suscripciones push.

- Sin workers.dev ni rutas públicas. Solo Pages (admira-live) accede mediante FOLD_NUBE.
- Configuración tras iniciar sesión: https://www.admira.live/fold-mix/configurar
- Player: /fold-mix/?device=mix-fold5 o /fold-mix/?device=mix-fold8. Añadir &lang=en para inglés.
- Órdenes: wake, play, next y mute. Despertar Mix se pone verde cuando el dispositivo confirma «reproduciendo».
- Con el player cerrado, la app Android Admira Mix escucha a Cloudflare y abre el player. Como alternativa, la PWA recibe Web Push y abre el player al tocar la notificación.
- Si no hay confirmación en la nube, Despertar Mix usa los canales anteriores y USB (Fold 8) como respaldo.

## Publicación
Desde la raíz del repositorio en Mac Studio: node tools/fold-nube-cloud-deploy.mjs
Después: ADMIRA_RELEASE_AGENT=Jensen ADMIRA_RELEASE_MACHINE=MacStudio ./deploy.sh

## Retirada
Publicar el commit anterior de Pages y quitar el enlace FOLD_NUBE de Pages. Si ya existía una versión anterior del Worker, usar wrangler rollback <version>. Si el Worker era nuevo, eliminarlo después de retirar Pages.
