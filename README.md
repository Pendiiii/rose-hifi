# Rosé Hi-Fi

![Rosé Hi-Fi preview with sample artwork](preview.png)

A dark retro theme for Spicetify with a 48 × 48 pixel album display, a working click wheel with Shuffle and Repeat, and a dedicated fullscreen layout.

Ein dunkles Spicetify-Theme mit Graphitrahmen, gedämpften Rosétönen und der Pixelschrift Pixelify Sans. In der rechten „Aktueller Titel“-Ansicht zeigt ein LCD das Albumcover in 48 × 48 Pixeln. Darunter steuert das Clickwheel Play/Pause sowie den vorherigen und nächsten Titel. Bei geschlossener Seitenleiste sitzt eine kompakte Variante in der Wiedergabeleiste. Ihre Display-Taste öffnet das LCD wieder. Im Spotify-Vollbild steht das LCD mit Titel und Clickwheel mittig auf dunklem Hintergrund. Das LCD öffnet sich von der Mitte und wechselt das Cover zeilenweise. Die Clickwheel-Tasten leuchten beim Drücken kurz auf. Die Animationen berücksichtigen die Systemeinstellung für reduzierte Bewegung.

## Spicetify Marketplace

Search for **Rosé Hi-Fi** under **Marketplace → Themes**. The theme uses JavaScript for the LCD, click wheel, and fullscreen view.

Tested with Spotify Desktop 1.3.11.2657 and Spicetify 2.46.7 on macOS.

## Installation unter macOS

Im Projektordner ausführen.

```sh
mkdir -p ~/.config/spicetify/Themes
cp -R RoseHiFi ~/.config/spicetify/Themes/
spicetify config current_theme RoseHiFi color_scheme Rose inject_css 1 replace_colors 1 inject_theme_js 1 overwrite_assets 1
spicetify apply
```

Wenn du mehrere Spicetify-Versionen installiert hast, verwende die Version, mit der Spotify bereits eingerichtet wurde.

Die Palette steht in `RoseHiFi/color.ini`, das Layout in `RoseHiFi/user.css` und die Steuerung in `RoseHiFi/theme.js`. Pixelify Sans liegt mit seiner SIL Open Font License unter `RoseHiFi/assets/rose-hifi/`. Nach Änderungen am Theme den Ordner erneut kopieren und `spicetify apply` ausführen.
