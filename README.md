# Helcrafters Technology Solutions website

A static, single-page site with an interactive 3D background built on Three.js.

- `index.html`: the page
- `assets/css/styles.css`: styles (responsive from phones to wide desktops)
- `assets/js/main.js`: menu, scroll reveals, card tilt, typewriter, contact form
- `src/scene.js`: the 3D scene source; `assets/js/scene.js` is its bundled build
- `thank-you.html`: shown after the contact form when JavaScript is off

## Editing the 3D scene

```
npm install
npm run build
```

The bundled file is committed, so Netlify serves the site as is with no build step.

## Contact form

The form uses Netlify Forms. After the first deploy, turn on email notifications in
Netlify under Site configuration > Forms > Form notifications.
